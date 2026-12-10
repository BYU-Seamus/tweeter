// AI-assisted: see AI-ATTRIBUTION.md
import { AuthToken, Dto, Status, User } from "tweeter-shared";
import { Context, SQSEvent, DynamoDBStreamEvent, APIGatewayProxyEvent } from "aws-lambda";
import { anything, capture, instance, mock, verify, when } from "@typestrong/ts-mockito";
import { AsyncPostingDAO, AudienceHistoryDAO, HistoryPosting, HistoryPlan, initialHistoryPlan } from "../src/dao/AsyncPostingDAO";
import { createHash } from "node:crypto";
import { SessionDAO } from "../src/dao/SessionDAO";
import { createServices } from "../src/handler/Services";
import { statusHandler } from "../src/handler/StatusHandler";
import { DAOFactory } from "../src/dao/DAOFactory";
import { UserDAO } from "../src/dao/UserDAO";
import { FeedChunkDAO } from "../src/dao/FeedChunkDAO";
import { PostingOutboxDAO } from "../src/dao/PostingOutboxDAO";
import { FeedDAO } from "../src/dao/FeedDAO";
import { FeedChunk } from "../src/dao/PostingChunks";
import { ConflictError, StorageError } from "../src/dao/Errors";
import { FeedChunkQueue } from "../src/queue/FeedChunkQueue";
import { PostWorkQueue } from "../src/queue/PostWorkQueue";
import { PostWorkReference } from "../src/queue/PostWorkReference";
import { AuthorizationService } from "../src/service/AuthorizationService";
import { AsyncPostService } from "../src/service/AsyncPostService";
import { HistoryPostingPlannerService } from "../src/service/HistoryPostingPlannerService";
import { PostingPlannerService } from "../src/service/PostingPlannerService";
import { PostingDeliveryService } from "../src/service/PostingDeliveryService";
import { FeedChunkDeliveryService } from "../src/service/FeedChunkDeliveryService";
import { PostingDispatchService } from "../src/service/PostingDispatchService";
import { dispatchOutboxStream } from "../src/handler/OutboxStreamHandler";
import { handler as planHandler } from "../src/handler/PlanPostingLambda";
import { handler as feedHandler } from "../src/handler/DeliverFeedChunkLambda";
import * as Workers from "../src/handler/Workers";

const user = new User("Stored", "Author", "@author", "photo"), token = new AuthToken("token", 0);
const reference = PostWorkReference.from({ authorAlias: user.alias, requestId: "posting-request-0001" });
const context = { getRemainingTimeInMillis: () => 60000 } as Context;
const event = (bodies: string[]) => ({ Records: bodies.map((body, i) => ({ messageId: String(i), body })) } as SQSEvent);
const stream = (refs: unknown[]) => ({ Records: refs.map((ref, i) => ({ eventName: "INSERT", dynamodb: { SequenceNumber: String(i + 1), NewImage: {
  ownerAlias: { S: "!posting-outbox" }, reference: { M: Object.fromEntries(Object.entries(ref as object).map(([k, v]) => [k, { S: v }])) }
} } })) } as DynamoDBStreamEvent);

describe("enabled asynchronous runtime", () => {
  let factory: DAOFactory, users: UserDAO, auth: AuthorizationService, posts: AsyncPostingDAO;
  let legacy: PostingDeliveryService, service: AsyncPostService;
  const incoming = new Status("Durably accepted", user, 0);
  const saved = (): HistoryPosting => ({ requestId: reference.requestId, deliveryMode: "history", recipientCount: 10000, audienceVersion: 7,
    status: { id: "0000000000001000#saved", timestamp: 1000, post: incoming.post, author: Dto.user(user) } });
  beforeEach(() => {
    factory = mock<DAOFactory>(); users = mock<UserDAO>(); auth = mock<AuthorizationService>(); posts = mock<AsyncPostingDAO>(); legacy = mock<PostingDeliveryService>();
    when(factory.users()).thenReturn(instance(users)); when(auth.authorize(token)).thenResolve(user.alias);
    when(posts.get(anything())).thenResolve(null);
    when(users.get(user.alias)).thenResolve({ profile: Dto.user(user), passwordHash: "private", followerCount: 10000, followeeCount: 0, relationshipVersion: 7, audienceHistoryReady: true });
    service = new AsyncPostService(instance(factory), instance(auth), instance(posts), instance(legacy), () => 1000, () => "saved");
  });
  afterEach(() => jest.restoreAllMocks());

  it("accepts 10k followers with a constant-size journal and no follower enumeration/feed work", async () => {
    await service.postStatus(token, incoming, reference.requestId);
    expect(capture(posts.accept).last()[0]).toEqual(saved());
    expect(Buffer.byteLength(JSON.stringify(capture(posts.accept).last()[0]))).toBeLessThan(1000);
    verify(factory.follows()).never(); verify(factory.feeds()).never(); verify(legacy.deliver(anything(), anything())).never();
    verify(auth.authorize(token)).once();
  });
  it("wires enabled acceptance through the real HTTP handler and session authorization once", async () => {
    const sessions = mock<SessionDAO>(), digest = createHash("sha256").update(token.token).digest("hex");
    when(factory.sessions()).thenReturn(instance(sessions));
    when(sessions.get(anything())).thenResolve({ tokenDigest: digest, alias: user.alias, lastActivity: 900, expiresAt: 2000 });
    when(sessions.refresh(anything(), anything(), anything())).thenResolve(true);
    const services = createServices(instance(factory), () => 1000, 1800000, instance(posts));
    const response = await statusHandler("post", services.status)({ body: JSON.stringify({ authToken: Dto.token(token),
      newStatus: Dto.status(incoming), requestId: reference.requestId }), isBase64Encoded: false } as APIGatewayProxyEvent, context, () => {});
    if (!response) throw new Error("Expected HTTP response");
    expect(response.statusCode).toBe(200); expect(JSON.parse(response.body)).toEqual({ success: true });
    expect(response.headers?.["Access-Control-Allow-Origin"]).toBe("*");
    verify(sessions.refresh(anything(), anything(), anything())).once(); verify(posts.accept(anything())).once();
    verify(factory.follows()).never();
  });

  it("returns an existing accepted post without profile lookup or replaying publication", async () => {
    when(posts.get(anything())).thenResolve(saved());
    await service.postStatus(token, incoming, reference.requestId);
    verify(users.get(anything())).never(); verify(posts.accept(anything())).never();
  });
  it("discovers a concurrent acceptance winner without changing content", async () => {
    when(posts.get(anything())).thenResolve(null).thenResolve(saved()); when(posts.accept(anything())).thenReject(new ConflictError());
    await service.postStatus(token, incoming, reference.requestId);
  });
  it("leaves a version race without a winner retryable", async () => {
    when(posts.accept(anything())).thenReject(new ConflictError());
    await expect(service.postStatus(token, incoming, reference.requestId)).rejects.toMatchObject({ statusCode: 409 });
  });
  it("does not report success after an uncertain acceptance transaction", async () => {
    when(posts.accept(anything())).thenReject(new StorageError());
    await expect(service.postStatus(token, incoming, reference.requestId)).rejects.toBeInstanceOf(StorageError);
  });
  it("rejects changed retry content", async () => {
    when(posts.get(anything())).thenResolve(saved());
    await expect(service.postStatus(token, new Status("different", user, 0), reference.requestId)).rejects.toMatchObject({ statusCode: 409 });
  });
  it("requires a populated retained audience to be migrated before accepting it", async () => {
    when(users.get(anything())).thenResolve({ profile: Dto.user(user), passwordHash: "private", followerCount: 27, followeeCount: 0 });
    await expect(service.postStatus(token, incoming, reference.requestId)).rejects.toMatchObject({ statusCode: 503 });
    verify(posts.accept(anything())).never();
  });
  it("accepts an empty legacy account without a backfill", async () => {
    when(users.get(anything())).thenResolve({ profile: Dto.user(user), passwordHash: "private", followerCount: 0, followeeCount: 0 });
    await service.postStatus(token, incoming, reference.requestId);
    expect(capture(posts.accept).last()[0].recipientCount).toBe(0);
  });
  it("resumes retained inline journals through their original delivery boundary", async () => {
    when(posts.get(anything())).thenResolve({ requestId: reference.requestId, status: saved().status, recipients: ["@reader"], delivered: 0 });
    await service.postStatus(token, incoming, reference.requestId);
    verify(legacy.deliver(anything(), anything())).once(); verify(posts.accept(anything())).never();
  });
  it("denies a forged actor before storage", async () => {
    await expect(service.postStatus(token, new Status("fake", new User("F", "U", "@other", "p"), 0), reference.requestId)).rejects.toMatchObject({ statusCode: 403 });
    verify(posts.get(anything())).never();
  });

  it("runs accepted version -> outbox stream -> first queue -> planner -> second queue -> all 10k feeds", async () => {
    const history = mock<AudienceHistoryDAO>(), chunks = mock<FeedChunkDAO>(), feeds = mock<FeedDAO>(), outbox = mock<PostingOutboxDAO>();
    const firstQueue = mock<PostWorkQueue>(), secondQueue = mock<FeedChunkQueue>(), legacyPlanner = mock<PostingPlannerService>();
    const stored = new Map<number, FeedChunk>(), rows = new Map<string, unknown>(), first: string[] = [], second: string[] = [];
    const recipients = Array.from({ length: 10000 }, (_, i) => `@r${i}`);
    let record: HistoryPosting | null = null, progress: HistoryPlan = initialHistoryPlan(), pending = false;
    when(posts.get(anything())).thenCall(async () => record);
    when(posts.accept(anything())).thenCall(async posting => { record = structuredClone(posting); pending = true; });
    when(posts.plan(anything())).thenCall(async () => structuredClone(progress));
    when(posts.advancePlan(anything(), anything(), anything())).thenCall(async (_ref, expected, next) => { expect(expected).toEqual(progress); progress = structuredClone(next); });
    when(history.page(anything(), anything(), anything(), anything())).thenCall(async (author, version, cursor) => {
      expect(author).toBe(user.alias); expect(version).toBe(7);
      const start = cursor === null ? 0 : Number(cursor), items = recipients.slice(start, start + 100);
      return { items, cursor: start + 100 >= recipients.length ? null : String(start + 100) };
    });
    when(chunks.prepare(anything(), anything())).thenCall(async (ref, chunk) => {
      const existing = stored.get(ref.chunkIndex);
      if (existing) expect(existing.recipients).toEqual(chunk.recipients);
      else stored.set(ref.chunkIndex, structuredClone(chunk));
    });
    when(chunks.get(anything())).thenCall(async ref => structuredClone(stored.get(ref.chunkIndex)));
    when(chunks.advance(anything(), anything(), anything())).thenCall(async (ref, _e, next) => { stored.get(ref.chunkIndex)!.delivered = next; return next; });
    when(feeds.deliver(anything(), anything())).thenCall(async (aliases, status) => { for (const alias of aliases) rows.set(`${alias}:${status.id}`, status); });
    when(firstQueue.send(anything())).thenCall(async ref => { first.push(JSON.stringify(ref)); });
    when(secondQueue.send(anything(), anything())).thenCall(async (ref, eligibleAt) => {
      expect(eligibleAt).toBe(record!.status.timestamp + second.length * 1000);
      second.push(JSON.stringify(ref));
    });
    when(outbox.remove(anything())).thenCall(async () => { pending = false; });
    const dispatch = new PostingDispatchService(instance(outbox), instance(firstQueue));
    const planner = new HistoryPostingPlannerService(instance(posts), instance(history), instance(chunks), instance(secondQueue), instance(legacyPlanner));
    const feed = new FeedChunkDeliveryService(instance(chunks), instance(feeds));
    jest.spyOn(Workers, "getWorkers").mockReturnValue({ dispatch, planner, feed });
    await service.postStatus(token, incoming, reference.requestId); expect(pending).toBe(true);
    expect(await dispatchOutboxStream(stream([reference]), dispatch, () => {})).toEqual({ batchItemFailures: [] });
    expect(pending).toBe(false);
    expect(await planHandler(event(first), context)).toEqual({ batchItemFailures: [] });
    expect(second).toHaveLength(100); expect(progress.complete).toBe(true);
    expect(await feedHandler(event(second.reverse()), context)).toEqual({ batchItemFailures: [] });
    expect(await feedHandler(event(second), context)).toEqual({ batchItemFailures: [] });
    expect(rows.size).toBe(10000); expect([...stored.values()].every(chunk => chunk.delivered === 100)).toBe(true);
    expect([...rows.values()].every(status => JSON.stringify(status) === JSON.stringify(record!.status))).toBe(true);
    verify(factory.follows()).never(); verify(legacyPlanner.plan(anything(), anything())).never();
  });
});
