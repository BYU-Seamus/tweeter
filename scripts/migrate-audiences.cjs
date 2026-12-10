// AI-assisted: see AI-ATTRIBUTION.md
// Run only after the history-writing deployment has completed and old invocations have drained.
const { execFileSync } = require("node:child_process");
const { DynamoDBClient, DescribeTableCommand } = require("@aws-sdk/client-dynamodb");
const { DynamoDBDocumentClient } = require("@aws-sdk/lib-dynamodb");
const { DynamoUserDAO } = require("../tweeter-server/dist/dao/aws/DynamoUserDAO");
const { DynamoFollowDAO } = require("../tweeter-server/dist/dao/aws/DynamoFollowDAO");
function storageConfig() {
  const read = name => { if (!process.env[name]?.trim()) throw new Error(`Missing migration configuration: ${name}`); return process.env[name]; };
  return { region: read("AWS_REGION"), usersTable: read("USERS_TABLE"), storiesTable: read("STORIES_TABLE"),
    followsTable: read("FOLLOWS_TABLE"), followerIndex: process.env.FOLLOWER_INDEX ?? "FolloweeIndex" };
}
const { migrateAudienceHistory } = require("../tweeter-server/dist/admin/MigrateAudienceHistory");
(async () => {
  const authors = [...new Set(process.argv.slice(2))], config = storageConfig();
  if (!authors.length || !process.env.TWEETER_EXPECTED_ACCOUNT) throw new Error("Provide explicit author aliases and TWEETER_EXPECTED_ACCOUNT");
  const identity = JSON.parse(execFileSync("aws", ["sts", "get-caller-identity", "--region", config.region, "--output", "json"], { encoding: "utf8" }));
  if (identity.Account !== process.env.TWEETER_EXPECTED_ACCOUNT) throw new Error("Unexpected AWS account; no migration writes performed");
  const resources = JSON.parse(execFileSync("aws", ["cloudformation", "describe-stack-resources", "--stack-name",
    process.env.TWEETER_STACK_NAME ?? "tweeter-users-dev", "--region", config.region, "--output", "json"], { encoding: "utf8" }));
  const expected = { UsersTable: config.usersTable, StoriesTable: config.storiesTable, FollowsTable: config.followsTable };
  for (const [logical, physical] of Object.entries(expected)) {
    if (!resources.StackResources?.some(resource => resource.LogicalResourceId === logical && resource.PhysicalResourceId === physical)) {
      throw new Error("Migration table does not match the selected stack");
    }
  }
  const raw = new DynamoDBClient({ region: config.region });
  for (const TableName of [config.usersTable, config.storiesTable, config.followsTable]) {
    const table = await raw.send(new DescribeTableCommand({ TableName }));
    if ((table.Table?.TableArn?.split(":")[4] !== identity.Account || table.Table?.TableArn?.split(":")[3] !== config.region)) throw new Error("Unexpected table account");
  }
  const document = DynamoDBDocumentClient.from(raw, { marshallOptions: { removeUndefinedValues: true } });
  const users = new DynamoUserDAO(document, config.usersTable);
  const follows = new DynamoFollowDAO(document, config.followsTable, config.usersTable, config.followerIndex, config.storiesTable);
  const factory = { users: () => users, follows: () => follows };
  for (const author of authors) console.log("Migrated audience", author, await migrateAudienceHistory(author, factory, document, config.storiesTable, config.usersTable));
})().catch(error => { console.error(error.message); process.exitCode = 1; });
