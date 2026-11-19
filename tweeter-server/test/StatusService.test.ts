// AI-assisted: see AI-ATTRIBUTION.md
import { AuthToken, Dto, FakeData, Status, User } from "tweeter-shared";
import { AuthorizationService } from "../src/service/AuthorizationService";
import { StatusService } from "../src/service/StatusService";

import { anything, instance, mock, when } from "@typestrong/ts-mockito";

describe("authorized dummy StatusService", () => {
  const authorization = mock<AuthorizationService>();
  when(authorization.authorize(anything())).thenResolve("@allen");
  const service = new StatusService(instance(authorization));
  const token = new AuthToken("dummy", 123);

  it.each(["loadMoreFeedItems", "loadMoreStoryItems"] as const)("%s preserves all dummy statuses and serialized last-item pagination", async (method) => {
    const expected = FakeData.instance.fakeStatuses;
    const actual: Status[] = [];
    let cursor: Status | null = null;
    let hasMore = true;
    while (hasMore) {
      const [page, more] = await service[method](token, "@allen", 7, cursor);
      expect(page.length).toBeGreaterThan(0);
      expect(page.length).toBeLessThanOrEqual(7);
      actual.push(...page);
      cursor = Dto.toStatus(JSON.parse(JSON.stringify(Dto.status(page[page.length - 1]))));
      hasMore = more;
      expect(actual.length).toBeLessThanOrEqual(expected.length);
    }
    expect(actual.map(Dto.status)).toEqual(expected.map(Dto.status));
    expect(await service[method](token, "@allen", 7, cursor)).toEqual([[], false]);
    // Both lists intentionally retain the original unfiltered FakeData behavior.
    expect(actual.some(status => status.user.alias !== "@allen")).toBe(true);
  });

  it.each(["loadMoreFeedItems", "loadMoreStoryItems"] as const)("%s restarts at the beginning for an unknown cursor", async (method) => {
    const cursor = new Status("unknown", new User("Missing", "User", "@missing", "image"), 0);
    expect(await service[method](token, "@allen", 5, cursor)).toEqual(await service[method](token, "@allen", 5, null));
  });

  it("accepts a post without modifying the dummy feed/story data", async () => {
    const before = FakeData.instance.fakeStatuses.map(Dto.status);
    const status = new Status("Hello @amy\nhttps://byu.edu", FakeData.instance.fakeUsers[0], 123);
    expect(await service.postStatus(token, status)).toBeUndefined();
    expect(FakeData.instance.fakeStatuses.map(Dto.status)).toEqual(before);
  });
});
