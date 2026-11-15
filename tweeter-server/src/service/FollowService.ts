// AI-assisted: see AI-ATTRIBUTION.md
import { AuthToken, FakeData, User } from "tweeter-shared";

export class FollowService {
  public async loadMoreFollowers(authToken: AuthToken, userAlias: string,
    pageSize: number, lastItem: User | null): Promise<[User[], boolean]> {
    return FakeData.instance.getPageOfUsers(lastItem, pageSize, userAlias);
  }

  public async loadMoreFollowees(authToken: AuthToken, userAlias: string,
    pageSize: number, lastItem: User | null): Promise<[User[], boolean]> {
    return FakeData.instance.getPageOfUsers(lastItem, pageSize, userAlias);
  }

  public async getFollowerCount(authToken: AuthToken, userAlias: string): Promise<number> {
    return FakeData.instance.getFollowerCount(userAlias);
  }

  public async getFolloweeCount(authToken: AuthToken, userAlias: string): Promise<number> {
    return FakeData.instance.getFolloweeCount(userAlias);
  }

  public async getIsFollowerStatus(authToken: AuthToken, followerAlias: string, userAlias: string): Promise<boolean> {
    return FakeData.instance.isFollower();
  }

  public async follow(authToken: AuthToken, userAlias: string): Promise<[number, number]> {
    return [await this.getFollowerCount(authToken, userAlias), await this.getFolloweeCount(authToken, userAlias)];
  }

  public async unfollow(authToken: AuthToken, userAlias: string): Promise<[number, number]> {
    return [await this.getFollowerCount(authToken, userAlias), await this.getFolloweeCount(authToken, userAlias)];
  }
}
