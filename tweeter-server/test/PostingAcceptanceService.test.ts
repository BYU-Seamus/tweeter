// AI-assisted: see AI-ATTRIBUTION.md
import { Dto, Status, User } from "tweeter-shared";
import { anything, capture, instance, mock, verify, when } from "@typestrong/ts-mockito";
import { PostingAcceptanceDAO } from "../src/dao/PostingAcceptanceDAO";
import { ConflictError, StorageError } from "../src/dao/Errors";
import { PostingRecord } from "../src/dao/Records";
import { PostingAcceptanceService } from "../src/service/PostingAcceptanceService";

const user = new User("Saved", "Author", "@author", "photo");
const source = new Status("Saved post", user, 1000, "0000000000001000#saved");
const snapshot = () => ({ requestId: "posting-request-0001", recipients: ["@reader"],
  status: { id: source.id!, timestamp: source.timestamp, post: source.post, author: Dto.user(user) } });

describe("durable queued acceptance", () => {
  let stories: PostingAcceptanceDAO, service: PostingAcceptanceService;
  beforeEach(() => {
    stories = mock<PostingAcceptanceDAO>(); service = new PostingAcceptanceService(instance(stories));
    when(stories.getPost(anything(), anything())).thenResolve(null);
  });

  it("atomically accepts a prepared snapshot and returns an explicit acceptance receipt", async () => {
    expect(await service.accept(snapshot(), 7, 1)).toEqual({ state: "accepted", requestId: snapshot().requestId, statusId: source.id });
    expect(capture(stories.acceptPost).last()).toEqual([{ ...snapshot(), delivered: 0, deliveryMode: "queued" }, 7, 1]);
  });

  it("returns the canonical receipt for duplicates without recapture, new IDs or resetting progress", async () => {
    const saved: PostingRecord = { ...snapshot(), delivered: 1, deliveryMode: "queued" };
    when(stories.getPost(anything(), anything())).thenResolve(saved);
    const proposed = snapshot(); proposed.status.id = "0000000000001000#different"; proposed.recipients = ["@new"];
    expect((await service.accept(proposed, 99, 1)).statusId).toBe(source.id);
    verify(stories.acceptPost(anything(), anything(), anything())).never();
  });

  it("resolves a concurrent acceptance from its durable winner", async () => {
    const saved: PostingRecord = { ...snapshot(), delivered: 0, deliveryMode: "queued" };
    when(stories.getPost(anything(), anything())).thenResolve(null).thenResolve(saved);
    when(stories.acceptPost(anything(), anything(), anything())).thenReject(new ConflictError());
    expect((await service.accept(snapshot(), 7, 1)).statusId).toBe(saved.status.id);
  });

  it("does not acknowledge a failed audience/version transaction with no saved intent", async () => {
    const error = new ConflictError();
    when(stories.acceptPost(anything(), anything(), anything())).thenReject(error);
    await expect(service.accept(snapshot(), 7, 1)).rejects.toBe(error);
  });

  it("recovers an ambiguous committed acceptance on a later same-request retry", async () => {
    let saved: PostingRecord | null = null;
    when(stories.getPost(anything(), anything())).thenCall(async () => saved);
    when(stories.acceptPost(anything(), anything(), anything())).thenCall(async posting => { saved = posting; throw new StorageError(); });
    await expect(service.accept(snapshot(), 7, 1)).rejects.toBeInstanceOf(StorageError);
    expect((await new PostingAcceptanceService(instance(stories)).accept(snapshot(), 7, 1)).statusId).toBe(source.id);
    verify(stories.acceptPost(anything(), anything(), anything())).once();
  });

  it.each(["content", "legacy", "author", "request"])("rejects incompatible saved %s", async kind => {
    const saved: PostingRecord = { ...snapshot(), delivered: 0, deliveryMode: "queued" };
    if (kind === "content") saved.status.post = "Different";
    if (kind === "legacy") delete saved.deliveryMode;
    if (kind === "author") saved.status.author.alias = "@other";
    if (kind === "request") saved.requestId = "another-request-0001";
    when(stories.getPost(anything(), anything())).thenResolve(saved);
    await expect(service.accept(snapshot(), 7, 1)).rejects.toBeInstanceOf(kind === "author" || kind === "request" ? StorageError : ConflictError);
    verify(stories.acceptPost(anything(), anything(), anything())).never();
  });

  it("does not retain mutable caller data across its first await", async () => {
    const proposed = snapshot();
    when(stories.getPost(anything(), anything())).thenCall(async () => {
      proposed.status.post = "Mutated"; proposed.recipients.push("@unexpected"); return null;
    });
    await service.accept(proposed, 7, 1);
    expect(capture(stories.acceptPost).last()[0]).toEqual({ ...snapshot(), delivered: 0, deliveryMode: "queued" });
  });
});
