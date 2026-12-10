// AI-assisted: see AI-ATTRIBUTION.md
import { DynamoDBDocumentClient, QueryCommand } from "@aws-sdk/lib-dynamodb";
import { APIGatewayProxyEvent, Context } from "aws-lambda";
import { UserDto } from "tweeter-shared";
import { anything, capture, instance, mock, verify, when } from "@typestrong/ts-mockito";
import { DAOFactory } from "../src/dao/DAOFactory";
import { UserDAO } from "../src/dao/UserDAO";
import { DynamoFollowDAO } from "../src/dao/aws/DynamoFollowDAO";
import { FollowService } from "../src/service/FollowService";
import { AuthorizationService } from "../src/service/AuthorizationService";
import { followHandler } from "../src/handler/FollowHandler";

// These are offline contract checks through real handler/service/adapter code.
// Query responses are fixtures, not proof of DynamoDB index propagation.
describe("relationship pagination across the JSON boundary", () => {
  it.each(["followers", "followees"] as const)("%s preserves all 12 users across pages and a deleted continuation edge", async direction => {
    const owner = "@owner";
    const profile = (alias: string): UserDto => ({ alias, firstName: "Real", lastName: alias, imageUrl: "stored-photo" });
    const aliases = Array.from({ length: 12 }, (_, i) => `@user${String(i).padStart(2, "0")}`);
    const edges = aliases.map(alias => ({ followerAlias: direction === "followers" ? alias : owner,
      followeeAlias: direction === "followers" ? owner : alias, createdAt: 1 }));
    const key = (i: number) => ({ followerAlias: edges[i].followerAlias, followeeAlias: edges[i].followeeAlias });
    const client = mock(DynamoDBDocumentClient), factory = mock<DAOFactory>(), users = mock<UserDAO>(), authorization = mock<AuthorizationService>();
    when(factory.follows()).thenReturn(new DynamoFollowDAO(instance(client), "follows", "users", "inverse-index", "stories"));
    when(factory.users()).thenReturn(instance(users));
    when(authorization.authorize(anything())).thenResolve("@viewer"); // Public relationship lists can belong to another user.
    when(users.get(anything())).thenCall(async alias => ({ profile: profile(alias), passwordHash: "never-public", followerCount: 0, followeeCount: 0 }));
    when(client.send(anything()))
      .thenResolve({ $metadata: {}, Items: edges.slice(0, 5), LastEvaluatedKey: key(4) })
      .thenResolve({ $metadata: {}, Items: edges.slice(5, 10), LastEvaluatedKey: key(9) })
      .thenResolve({ $metadata: {}, Items: edges.slice(10) })
      .thenResolve({ $metadata: {}, Items: [] });
    const handler = followHandler(direction, new FollowService(instance(factory), instance(authorization)));
    let lastUser: UserDto | null = null;
    const collected: UserDto[] = [];
    for (let page = 0; page < 4; page++) {
      const response = await handler({ body: JSON.stringify({ authToken: { token: "bearer", timestamp: 0 },
        userAlias: owner, pageSize: 5, lastUser }) } as APIGatewayProxyEvent, {} as Context, () => {});
      if (!response) throw new Error("Expected proxy response");
      expect(response.statusCode).toBe(200);
      const result = JSON.parse(response.body);
      expect(result.hasMore).toBe(page < 2);
      expect(result.users).toEqual(aliases.slice(page * 5, page * 5 + 5).map(profile));
      expect(response.body).not.toContain("passwordHash");
      expect(response.body).not.toContain("createdAt");
      const query = (capture(client.send).last()[0] as QueryCommand).input;
      expect(query.ExclusiveStartKey).toEqual(page === 0 ? undefined : key(page === 1 ? 4 : page === 2 ? 9 : 11));
      expect(query.IndexName).toBe(direction === "followers" ? "inverse-index" : undefined);
      expect(query.ConsistentRead).toBe(direction === "followees");
      collected.push(...result.users);
      if (result.users.length) lastUser = result.users[result.users.length - 1];
      if (page === 0) {
        // The last profile/edge from page one need not exist at the next request.
        // No cursor lookup, global state, or cursor embedded in a User is required.
        when(users.get(aliases[4])).thenResolve(null);
      }
    }
    expect(collected.map(user => user.alias)).toEqual(aliases);
    expect(new Set(collected.map(user => user.alias)).size).toBe(12);
    verify(client.send(anything())).times(4);
  });
});
