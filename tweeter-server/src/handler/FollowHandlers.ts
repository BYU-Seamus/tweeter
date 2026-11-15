// AI-assisted: see AI-ATTRIBUTION.md
import { AuthToken, CountResponse, FollowResponse, IsFollowerRequest, IsFollowerResponse, PagedResponse, PagedUserRequest, User, UserDto, UserRequest } from "tweeter-shared";
import { FollowService } from "../service/FollowService";
import { handler, page, strings, token } from "./Validation";

const service = new FollowService();
const userRequest = (r: Record<string, unknown>) => { token(r.authToken); strings(r, "userAlias"); };
const userPage = (r: Record<string, unknown>) => { token(r.authToken); page(r, "user"); };

export const followers = handler<PagedUserRequest, PagedResponse<UserDto>>(userPage, async r => {
  const [items, hasMore] = await service.loadMoreFollowers(AuthToken.fromDto(r.authToken), r.userAlias,
    r.pageSize, r.lastItem === null ? null : User.fromDto(r.lastItem));
  return { success: true, items: items.map(u => u.dto), hasMore };
});

export const followees = handler<PagedUserRequest, PagedResponse<UserDto>>(userPage, async r => {
  const [items, hasMore] = await service.loadMoreFollowees(AuthToken.fromDto(r.authToken), r.userAlias,
    r.pageSize, r.lastItem === null ? null : User.fromDto(r.lastItem));
  return { success: true, items: items.map(u => u.dto), hasMore };
});

export const followerCount = handler<UserRequest, CountResponse>(userRequest, async r => ({
  success: true, count: await service.getFollowerCount(AuthToken.fromDto(r.authToken), r.userAlias),
}));

export const followeeCount = handler<UserRequest, CountResponse>(userRequest, async r => ({
  success: true, count: await service.getFolloweeCount(AuthToken.fromDto(r.authToken), r.userAlias),
}));

export const isFollower = handler<IsFollowerRequest, IsFollowerResponse>(r => {
  userRequest(r); strings(r, "followerAlias");
}, async r => ({
  success: true, isFollower: await service.getIsFollowerStatus(AuthToken.fromDto(r.authToken), r.followerAlias, r.userAlias),
}));

export const follow = handler<UserRequest, FollowResponse>(userRequest, async r => {
  const [followerCount, followeeCount] = await service.follow(AuthToken.fromDto(r.authToken), r.userAlias);
  return { success: true, followerCount, followeeCount };
});

export const unfollow = handler<UserRequest, FollowResponse>(userRequest, async r => {
  const [followerCount, followeeCount] = await service.unfollow(AuthToken.fromDto(r.authToken), r.userAlias);
  return { success: true, followerCount, followeeCount };
});
