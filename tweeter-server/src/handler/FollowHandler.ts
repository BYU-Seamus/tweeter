// AI-assisted: see AI-ATTRIBUTION.md
import { APIGatewayProxyHandler } from "aws-lambda";
import { Dto, FollowResponse, FollowCountResponse, IsFollowerResponse, UserPageResponse } from "tweeter-shared";
import { FollowService } from "../service/FollowService";
import { apiHandler, BadRequest, text, token, user } from "./ApiHandler";

type Operation = "followers" | "followees" | "is-follower" | "follower-count" | "followee-count" | "follow" | "unfollow";
type FollowApiResponse = UserPageResponse | IsFollowerResponse | FollowCountResponse | FollowResponse;

export function followHandler(operation: Operation, service: FollowService): APIGatewayProxyHandler {
  return apiHandler(async (body): Promise<FollowApiResponse> => {
    const authToken = token(body);
    if (operation === "followers" || operation === "followees") {
      const alias = text(body, "userAlias");
      const pageSize = body.pageSize;
      if (typeof pageSize !== "number" || !Number.isSafeInteger(pageSize) || pageSize <= 0 || pageSize > 100) {
        throw new BadRequest("pageSize must be between 1 and 100");
      }
      const lastUser = body.lastUser === null ? null : user(body, "lastUser");
      const [users, hasMore] = operation === "followers"
        ? await service.loadMoreFollowers(authToken, alias, pageSize, lastUser)
        : await service.loadMoreFollowees(authToken, alias, pageSize, lastUser);
      return { success: true, users: users.map(Dto.user), hasMore };
    }
    const selected = user(body, "user");
    switch (operation) {
      case "is-follower":
        return { success: true, isFollower: await service.getIsFollowerStatus(authToken, selected, user(body, "selectedUser")) };
      case "follower-count":
        return { success: true, count: await service.getFollowerCount(authToken, selected) };
      case "followee-count":
        return { success: true, count: await service.getFolloweeCount(authToken, selected) };
      case "follow":
      case "unfollow": {
        const [followerCount, followeeCount] = await service[operation](authToken, selected);
        return { success: true, followerCount, followeeCount };
      }
    }
  });
}
