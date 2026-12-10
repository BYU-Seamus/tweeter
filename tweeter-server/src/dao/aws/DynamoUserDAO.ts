// AI-assisted: see AI-ATTRIBUTION.md
import { DynamoDBDocumentClient, GetCommand, PutCommand } from "@aws-sdk/lib-dynamodb";
import { UserDAO } from "../UserDAO";
import { UserRecord } from "../Records";
import { storageCall } from "./DynamoErrors";

export class DynamoUserDAO implements UserDAO {
  constructor(private readonly client: DynamoDBDocumentClient, private readonly table: string) {}
  async create(user: UserRecord): Promise<void> {
    await storageCall(() => this.client.send(new PutCommand({
      TableName: this.table, Item: { ...user, alias: user.profile.alias },
      ConditionExpression: "attribute_not_exists(alias)"
    })));
  }
  async get(alias: string): Promise<UserRecord | null> {
    const result = await storageCall(() => this.client.send(new GetCommand({
      TableName: this.table, Key: { alias }, ConsistentRead: true
    })));
    if (!result.Item) return null;
    const { profile, passwordHash, followerCount, followeeCount, relationshipVersion, audienceHistoryReady } = result.Item;
    return { profile, passwordHash, followerCount, followeeCount,
      ...(relationshipVersion === undefined ? {} : { relationshipVersion }),
      ...(audienceHistoryReady === undefined ? {} : { audienceHistoryReady }) } as UserRecord;
  }
}
