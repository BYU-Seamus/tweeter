// AI-assisted: see AI-ATTRIBUTION.md
import { DynamoDBDocumentClient, PutCommand, GetCommand, UpdateCommand } from "@aws-sdk/lib-dynamodb";
import { DAOFactory } from "../dao/DAOFactory";
import { audienceHistoryKey } from "../dao/aws/DynamoAudienceHistoryDAO";
import { conditionalFailure } from "../dao/aws/DynamoErrors";

/** One-time, explicit-author backfill after all relationship writers use history. Never scans or overwrites intervals. */
export async function migrateAudienceHistory(author: string, factory: Pick<DAOFactory, "users" | "follows">, client: DynamoDBDocumentClient,
  storiesTable: string, usersTable: string): Promise<number> {
  const user = await factory.users().get(author);
  if (!user) throw new Error("Migration author is missing");
  const version = user.relationshipVersion ?? 0, recipients = new Set<string>();
  let cursor: string | null = null;
  do {
    const page = await factory.follows().followers(author, { limit: 100, cursor });
    for (const candidate of page.items) {
      const edge = await factory.follows().get(candidate.followerAlias, author);
      if (!edge || recipients.has(edge.followerAlias)) continue;
      const start = edge.historyStartVersion ?? 0, key = audienceHistoryKey(author, edge.followerAlias, start);
      try {
        await client.send(new PutCommand({ TableName: storiesTable, Item: { ...key, recipientAlias: edge.followerAlias, startVersion: start },
          ConditionExpression: "attribute_not_exists(statusKey)" }));
      } catch (error) {
        if (!conditionalFailure(error)) throw error;
        const row = (await client.send(new GetCommand({ TableName: storiesTable, Key: key, ConsistentRead: true }))).Item;
        if (!row || row.recipientAlias !== edge.followerAlias || row.startVersion !== start || row.endVersion !== undefined) throw new Error("Audience changed or interval needs inspection; retry migration on a quiet graph");
      }
      recipients.add(edge.followerAlias);
    }
    if (page.cursor !== null && page.cursor === cursor) throw new Error("Migration pagination did not advance");
    cursor = page.cursor;
  } while (cursor !== null);
  if (recipients.size !== user.followerCount) throw new Error("Follower index has not converged; retry migration");
  await client.send(new UpdateCommand({ TableName: usersTable, Key: { alias: author }, UpdateExpression: "SET audienceHistoryReady = :ready",
    ConditionExpression: `attribute_exists(alias) AND followerCount = :count AND ${version === 0
      ? "(attribute_not_exists(relationshipVersion) OR relationshipVersion = :version)" : "relationshipVersion = :version"}`,
    ExpressionAttributeValues: { ":ready": true, ":count": user.followerCount, ":version": version }
  }));
  return recipients.size;
}
