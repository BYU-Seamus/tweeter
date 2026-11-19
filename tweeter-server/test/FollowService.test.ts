// AI-assisted: see AI-ATTRIBUTION.md
import { AuthToken, Dto, FakeData } from "tweeter-shared";
import { anything, instance, mock, reset, spy, verify, when } from "@typestrong/ts-mockito";
import { AuthorizationService } from "../src/service/AuthorizationService";
import { FollowService } from "../src/service/FollowService";

describe("dummy FollowService", () => {
  const authorization = mock<AuthorizationService>();
  when(authorization.authorize(anything())).thenResolve("@allen");
  const service = new FollowService(instance(authorization));
  const token = new AuthToken("dummy", 123);
  const selected = FakeData.instance.fakeUsers[0];

  it.each(["loadMoreFollowers", "loadMoreFollowees"] as const)("%s omits the selected alias and pages without gaps", async (method) => {
    const expected = FakeData.instance.fakeUsers.filter(user => user.alias !== selected.alias);
    const received = [];
    let cursor = null;
    let hasMore = true;
    while (hasMore) {
      const [page, more] = await service[method](token, selected.alias, 5, cursor);
      expect(page.length).toBeGreaterThan(0);
      expect(page.length).toBeLessThanOrEqual(5);
      received.push(...page);
      // Simulate the serialization boundary before requesting the next page.
      cursor = Dto.toUser(JSON.parse(JSON.stringify(Dto.user(page[page.length - 1]))));
      hasMore = more;
    }
    expect(received).toEqual(expected);
    expect(await service[method](token, selected.alias, 5, cursor)).toEqual([[], false]);
  });

  it("returns a boolean follower status", async () => {
    expect(typeof await service.getIsFollowerStatus(token, selected, FakeData.instance.fakeUsers[1])).toBe("boolean");
  });

  it.each(["getFollowerCount", "getFolloweeCount"] as const)("%s returns a dummy count between 1 and 10", async (method) => {
    const count = await service[method](token, selected);
    expect(Number.isInteger(count)).toBe(true);
    expect(count).toBeGreaterThanOrEqual(1);
    expect(count).toBeLessThanOrEqual(10);
  });

  it.each(["follow", "unfollow"] as const)("%s returns follower then followee counts for the selected user", async (method) => {
    const realService = new FollowService(instance(authorization));
    const data = spy(FakeData.instance);
    when(data.getFollowerCount(selected.alias)).thenReturn(7);
    when(data.getFolloweeCount(selected.alias)).thenReturn(3);
    expect(await realService[method](token, selected)).toEqual([7, 3]);
    verify(data.getFollowerCount(selected.alias)).once();
    verify(data.getFolloweeCount(selected.alias)).once();
    reset(data);
  });
});
