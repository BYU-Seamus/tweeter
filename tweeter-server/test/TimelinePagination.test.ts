// AI-assisted: see AI-ATTRIBUTION.md
import { DynamoDBDocumentClient, QueryCommand } from "@aws-sdk/lib-dynamodb";
import { APIGatewayProxyEvent, Context } from "aws-lambda";
import { StatusDto } from "tweeter-shared";
import { anything, capture, instance, mock, verify, when } from "@typestrong/ts-mockito";
import { DAOFactory } from "../src/dao/DAOFactory";
import { DynamoStoryDAO } from "../src/dao/aws/DynamoStoryDAO";
import { DynamoFeedDAO } from "../src/dao/aws/DynamoFeedDAO";
import { AuthorizationService } from "../src/service/AuthorizationService";
import { StatusService } from "../src/service/StatusService";
import { statusHandler } from "../src/handler/StatusHandler";
import { Dto, Status, User } from "tweeter-shared";

describe("timeline pagination through JSON, service and adapter", () => {
  it.each(["feed", "story"] as const)("%s keeps all equal-time identities over 12 items and an empty terminal request", async kind => {
    const factory = mock<DAOFactory>(), client = mock(DynamoDBDocumentClient), authorization = mock<AuthorizationService>();
    const owner = kind === "feed" ? "@reader" : "@writer";
    const author = { alias: "@writer", firstName: "Writer", lastName: "User", imageUrl: "photo" };
    const statuses = Array.from({ length: 12 }, (_, i) => ({ id: `0000000000001000#status${String(11 - i).padStart(2, "0")}`, timestamp: 1000, post: "Same text", author }));
    when(factory.stories()).thenReturn(new DynamoStoryDAO(instance(client), "stories", "users"));
    when(factory.feeds()).thenReturn(new DynamoFeedDAO(instance(client), "feeds"));
    when(authorization.authorize(anything())).thenResolve("@reader");
    const key = (i: number) => ({ ownerAlias: owner, statusKey: statuses[i].id });
    when(client.send(anything())).thenResolve({ $metadata: {}, Items: statuses.slice(0, 5).map(status => ({ status })), LastEvaluatedKey: key(4) })
      .thenResolve({ $metadata: {}, Items: statuses.slice(5, 10).map(status => ({ status })), LastEvaluatedKey: key(9) })
      .thenResolve({ $metadata: {}, Items: statuses.slice(10).map(status => ({ status })) })
      .thenResolve({ $metadata: {}, Items: [] });
    const handler = statusHandler(kind, new StatusService(instance(factory), instance(authorization)));
    let lastItem: StatusDto | null = null;
    const ids: string[] = [];
    for (let page = 0; page < 4; page++) {
      const response = await handler({ body: JSON.stringify({ authToken: { token: "bearer", timestamp: 0 }, userAlias: owner, pageSize: 5, lastItem }) } as APIGatewayProxyEvent, {} as Context, () => {});
      if (!response) throw new Error("Expected proxy response");
      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.hasMore).toBe(page < 2);
      ids.push(...body.statuses.map((item: StatusDto) => item.id));
      const query = (capture(client.send).last()[0] as QueryCommand).input;
      expect(query.ScanIndexForward).toBe(false);
      expect(query.ConsistentRead).toBe(true);
      expect(query.ExclusiveStartKey).toEqual(page === 0 ? undefined : key(page === 1 ? 4 : page === 2 ? 9 : 11));
      expect(query.KeyConditionExpression).toContain("statusKey BETWEEN"); // Posting journal rows cannot enter story pages.
      expect(query.FilterExpression).toBeUndefined();
      if (body.statuses.length) lastItem = body.statuses[body.statuses.length - 1];
    }
    expect(ids).toEqual(statuses.map(status => status.id));
    expect(new Set(ids).size).toBe(12);
    verify(client.send(anything())).times(4);
  });

  it("preserves persisted identities in DTO and domain JSON roundtrips and distinguishes otherwise identical posts", () => {
    const author = new User("A", "User", "@a", "photo");
    const first = new Status("Same", author, 1000, "0000000000001000#one");
    const second = new Status("Same", author, 1000, "0000000000001000#two");
    expect(Dto.toStatus(JSON.parse(JSON.stringify(Dto.status(first)))).id).toBe(first.id);
    expect(Status.fromJson(first.toJson())?.id).toBe(first.id);
    expect(first.equals(second)).toBe(false);
  });
});
