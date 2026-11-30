// AI-assisted: see AI-ATTRIBUTION.md
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient } from "@aws-sdk/lib-dynamodb";
import { S3Client } from "@aws-sdk/client-s3";
import { DAOFactory } from "../DAOFactory";
import { DynamoUserDAO } from "./DynamoUserDAO";
import { DynamoSessionDAO } from "./DynamoSessionDAO";
import { DynamoFollowDAO } from "./DynamoFollowDAO";
import { DynamoStoryDAO } from "./DynamoStoryDAO";
import { DynamoFeedDAO } from "./DynamoFeedDAO";
import { S3ProfileImageDAO } from "./S3ProfileImageDAO";

export interface AwsStorageConfig {
  region: string;
  usersTable: string;
  sessionsTable: string;
  followsTable: string;
  followerIndex: string;
  storiesTable: string;
  feedsTable: string;
  profileBucket: string;
}
export interface AwsStorageClients { document: DynamoDBDocumentClient; s3: S3Client; }
const clientsByRegion = new Map<string, AwsStorageClients>();
function sharedClients(region: string): AwsStorageClients {
  let clients = clientsByRegion.get(region);
  if (!clients) {
    clients = { document: DynamoDBDocumentClient.from(new DynamoDBClient({ region }), {
      marshallOptions: { removeUndefinedValues: true }
    }), s3: new S3Client({ region }) };
    clientsByRegion.set(region, clients);
  }
  return clients;
}
export function storageConfig(environment: NodeJS.ProcessEnv = process.env): AwsStorageConfig {
  const read = (name: string) => {
    const value = environment[name];
    if (!value?.trim()) throw new Error(`Missing storage configuration: ${name}`);
    return value;
  };
  return { region: read("AWS_REGION"), usersTable: read("USERS_TABLE"), sessionsTable: read("SESSIONS_TABLE"),
    followsTable: read("FOLLOWS_TABLE"), followerIndex: read("FOLLOWER_INDEX"),
    storiesTable: read("STORIES_TABLE"), feedsTable: read("FEEDS_TABLE"), profileBucket: read("PROFILE_BUCKET") };
}

/** Construct at the Lambda composition root, never inside a service. No requests at construction. */
export class AwsDAOFactory implements DAOFactory {
  private readonly userDAO: DynamoUserDAO;
  private readonly sessionDAO: DynamoSessionDAO;
  private readonly followDAO: DynamoFollowDAO;
  private readonly storyDAO: DynamoStoryDAO;
  private readonly feedDAO: DynamoFeedDAO;
  private readonly imageDAO: S3ProfileImageDAO;
  constructor(config: AwsStorageConfig, clients: AwsStorageClients = sharedClients(config.region)) {
    this.userDAO = new DynamoUserDAO(clients.document, config.usersTable);
    this.sessionDAO = new DynamoSessionDAO(clients.document, config.sessionsTable);
    this.followDAO = new DynamoFollowDAO(clients.document, config.followsTable, config.usersTable, config.followerIndex);
    this.storyDAO = new DynamoStoryDAO(clients.document, config.storiesTable, config.usersTable);
    this.feedDAO = new DynamoFeedDAO(clients.document, config.feedsTable);
    this.imageDAO = new S3ProfileImageDAO(clients.s3, config.profileBucket, config.region);
  }
  users() { return this.userDAO; }
  sessions() { return this.sessionDAO; }
  follows() { return this.followDAO; }
  stories() { return this.storyDAO; }
  feeds() { return this.feedDAO; }
  profileImages() { return this.imageDAO; }
}
