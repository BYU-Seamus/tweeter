// AI-assisted: see AI-ATTRIBUTION.md
import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DynamoDBClient, DescribeTableCommand } from "@aws-sdk/client-dynamodb";
import { BatchGetCommand, DynamoDBDocumentClient, GetCommand, QueryCommand } from "@aws-sdk/lib-dynamodb";
import { GetQueueAttributesCommand, SQSClient } from "@aws-sdk/client-sqs";
import { Dto } from "tweeter-shared";
import { ServerFacade } from "../src/network/ServerFacade";
import { FixtureStateFile, fixtureAlias } from "./load-fixture/FixtureState";
import { DeliveryRow, ExpectedStatus, observeDelivery } from "./load-fixture/ObserveDelivery";
import { drainWorkQueues } from "./load-fixture/DrainQueues";

async function main() {
  const read = (name: string) => { const value = process.env[name]; if (!value) throw new Error(`Missing ${name}`); return value; };
  const identity = { apiUrl: read("TWEETER_API_URL").replace(/\/$/, ""), scope: read("TWEETER_LOAD_SCOPE"), followers: Number(process.env.TWEETER_LOAD_FOLLOWERS ?? 10000) };
  const statePath = process.env.TWEETER_LOAD_STATE ?? join(tmpdir(), `tweeter-load-${identity.scope}.json`);
  await readFile(statePath); // A measurement must never silently create replacement fixture credentials.
  const state = await new FixtureStateFile(statePath, identity).loadOrCreate();
  if (!state.verifiedAt || state.nextMember !== state.followers) throw new Error("Complete and verify the fixture before measuring");
  const region = read("AWS_REGION"), account = read("TWEETER_EXPECTED_ACCOUNT");
  const feeds = read("FEEDS_TABLE"), stories = read("STORIES_TABLE"), users = read("USERS_TABLE");
  const runs = Number(process.env.TWEETER_MEASURE_RUNS ?? 1);
  if (!Number.isInteger(runs) || runs < 1 || runs > 12) throw new Error("Measurement runs must be 1–12");
  const raw = new DynamoDBClient({ region, maxAttempts: 4 });
  const client = DynamoDBDocumentClient.from(raw);
  const queues = [read("POST_WORK_QUEUE_URL"), read("FEED_WORK_QUEUE_URL")];
  if (queues.some(value => { const url = new URL(value); return url.protocol !== "https:" || url.hostname !== `sqs.${region}.amazonaws.com` || !url.pathname.startsWith(`/${account}/`); })) throw new Error("Unexpected work queue account/region");
  const sqs = new SQSClient({ region, maxAttempts: 4 });
  const drainQueues = () => drainWorkQueues(async remainingMs => {
    const states = await Promise.all(queues.map(QueueUrl => sqs.send(new GetQueueAttributesCommand({ QueueUrl,
      AttributeNames: ["ApproximateNumberOfMessages", "ApproximateNumberOfMessagesNotVisible", "ApproximateNumberOfMessagesDelayed"],
    }), { abortSignal: AbortSignal.timeout(Math.ceil(remainingMs)) })));
    return states.map(state => ({ visible: Number(state.Attributes?.ApproximateNumberOfMessages),
      inFlight: Number(state.Attributes?.ApproximateNumberOfMessagesNotVisible), delayed: Number(state.Attributes?.ApproximateNumberOfMessagesDelayed) }));
  });
  const capacities = [];
  for (const TableName of [feeds, stories, users]) {
    const table = (await raw.send(new DescribeTableCommand({ TableName }))).Table!;
    if (table.TableArn?.split(":")[4] !== account || table.TableArn.split(":")[3] !== region || table.TableStatus !== "ACTIVE" ||
      table.BillingModeSummary?.BillingMode === "PAY_PER_REQUEST") throw new Error("Unexpected table account, region, state or billing mode");
    if (TableName === feeds && (!table.ProvisionedThroughput?.WriteCapacityUnits || table.ProvisionedThroughput.WriteCapacityUnits > 100)) throw new Error("Feed capacity must be provisioned and <=100 WCUs");
    capacities.push({ table: TableName, read: table.ProvisionedThroughput?.ReadCapacityUnits, write: table.ProvisionedThroughput?.WriteCapacityUnits });
  }
  const authorAlias = fixtureAlias(state, "author");
  const metadata = (await client.send(new GetCommand({ TableName: users, Key: { alias: authorAlias }, ConsistentRead: true }))).Item;
  if (!metadata?.audienceHistoryReady || metadata.followerCount !== state.followers) throw new Error("Fixture audience readiness/count is inconsistent");
  const aliases = Array.from({ length: state.followers }, (_, index) => fixtureAlias(state, index));
  const members = new Set<string>();
  let cursor: Record<string, any> | undefined;
  do {
    const page = await client.send(new QueryCommand({ TableName: stories, ConsistentRead: true,
      KeyConditionExpression: "ownerAlias = :owner AND begins_with(statusKey, :member)",
      ExpressionAttributeValues: { ":owner": `!audience#${Buffer.from(authorAlias).toString("base64url")}`, ":member": "!member#" }, ExclusiveStartKey: cursor }));
    for (const row of page.Items ?? []) {
      if (row.startVersion <= metadata.relationshipVersion && (row.endVersion === undefined || row.endVersion > metadata.relationshipVersion)) {
        if (members.has(row.recipientAlias)) throw new Error("Duplicate active audience membership");
        members.add(row.recipientAlias);
      }
    }
    cursor = page.LastEvaluatedKey;
  } while (cursor);
  if (members.size !== aliases.length || aliases.some(alias => !members.has(alias))) throw new Error("Stored membership history differs from every expected fixture recipient");
  const facade = new ServerFacade(identity.apiUrl);
  const [author, token] = await facade.login({ alias: authorAlias, password: state.password });
  const output = process.env.TWEETER_MEASURE_OUTPUT ?? join(tmpdir(), `tweeter-measure-${identity.scope}`);
  await mkdir(output, { recursive: true, mode: 0o700 });
  const nativeFetch = globalThis.fetch;
  globalThis.fetch = (input, init) => nativeFetch(input, { ...init, signal: init?.signal ?? AbortSignal.timeout(40_000) });
  try {
    // Match the author opening the feed before using its composer. This does not invoke/warm PostStatus.
    await facade.loadMoreFeedItems({ authToken: Dto.token(token), userAlias: authorAlias, pageSize: 5, lastItem: null });
    for (let run = 0; run < runs; run++) {
      const queueDrain = await drainQueues();
      const requestId = randomUUID(), text = `Sustained delivery ${identity.scope} ${requestId}\nhttps://byu.edu`;
      const startedAt = new Date().toISOString(), started = performance.now();
      // Exactly one HTTP request: a retry must never disguise acknowledgement latency.
      await facade.postStatus({ authToken: Dto.token(token), newStatus: { post: text, user: Dto.user(author), timestamp: 0 }, requestId });
      const acknowledgementMs = performance.now() - started;
      const [story] = await facade.loadMoreStoryItems({ authToken: Dto.token(token), userAlias: authorAlias, pageSize: 1, lastItem: null });
      const saved = story[0];
      if (!saved?.id || saved.post !== text || saved.user.alias !== authorAlias) throw new Error("Measured story identity differs from the submitted post");
      const expected: ExpectedStatus = { id: saved.id, post: saved.post, timestamp: saved.timestamp, author: Dto.user(saved.user) };
      const journal = (await client.send(new GetCommand({ TableName: stories, Key: { ownerAlias: authorAlias, statusKey: `!post#${requestId}` }, ConsistentRead: true }))).Item;
      if (journal?.posting?.deliveryMode !== "history" || journal.posting.recipientCount !== state.followers || journal.posting.audienceVersion !== metadata.relationshipVersion) throw new Error("Measured post did not accept the verified history audience");
      const path = join(output, `${startedAt.replace(/[:.]/g, "-")}-${requestId}.json`);
      const accepted = { startedAt, nodeVersion: process.version, scope: identity.scope, authorAlias, requestId,
        statusId: saved.id, capacities, queueDrain, acknowledgementMs };
      // Preserve accepted-post identity/timing even if observation later fails. Only a
      // completed report below can establish delivery or pass a latency target.
      await writeFile(path, JSON.stringify({ phase: "accepted", ...accepted }, null, 2) + "\n", { mode: 0o600 });
      const delivery = await observeDelivery(aliases, expected, async (batch, remainingMs) => {
        const result = await client.send(new BatchGetCommand({ RequestItems: { [feeds]: {
          Keys: batch.map(ownerAlias => ({ ownerAlias, statusKey: expected.id })), ConsistentRead: true,
        } } }), { abortSignal: AbortSignal.timeout(Math.ceil(remainingMs)) });
        // Missing and unprocessed keys both remain unconfirmed for the next bounded round.
        return (result.Responses?.[feeds] ?? []) as DeliveryRow[];
      }, started);
      const pages = [];
      for (const alias of [aliases[0], aliases[aliases.length - 1]]) {
        const [reader, readerToken] = await facade.login({ alias, password: state.password });
        try {
          let lastItem = null;
          let previousId: string | undefined;
          for (let page = 0; page < 3; page++) {
            const before = performance.now();
            const [items, more] = await facade.loadMoreFeedItems({ authToken: Dto.token(readerToken), userAlias: reader.alias, pageSize: 5, lastItem });
            const elapsedMs = performance.now() - before;
            pages.push({ alias, page, elapsedMs, items: items.length });
            if (page === 0 && items[0]?.id !== saved.id) throw new Error("Measured API feed does not expose the accepted status");
            for (const item of items) {
              if (!item.id || (previousId && item.id >= previousId)) throw new Error("Measured feed page IDs repeat or are unordered");
              previousId = item.id;
            }
            if (!more) break;
            if (!items.length) throw new Error("Empty continuing feed page");
            lastItem = Dto.status(items[items.length - 1]);
          }
        } finally { await facade.logout({ authToken: Dto.token(readerToken) }); }
      }
      const result = { phase: "complete", ...accepted, delivery, pages, targetsMet: state.followers === 10000 && acknowledgementMs < 1000 && delivery.complete && delivery.elapsedMs <= 120_000 && pages.every(page => page.elapsedMs < 1000) };
      await writeFile(path, JSON.stringify(result, null, 2) + "\n", { mode: 0o600 });
      console.log(JSON.stringify({ run: run + 1, requestId, acknowledgementMs, observed: delivery.observed, complete: delivery.complete,
        deliveryMs: delivery.elapsedMs, maxJsonBytes: delivery.maxJsonBytes, maxPageMs: Math.max(...pages.map(page => page.elapsedMs)), targetsMet: result.targetsMet, report: path }));
      if (!delivery.complete) throw new Error("Measured delivery did not complete; inspect retained queues and workers before another run");
    }
  } finally { globalThis.fetch = nativeFetch; await facade.logout({ authToken: Dto.token(token) }); raw.destroy(); sqs.destroy(); }
}
main().catch(error => { console.error(`Load measurement failed (${(error as { statusCode?: number }).statusCode ?? (error as Error).name}); inspect the private state and recorded observations.`); process.exitCode = 1; });
