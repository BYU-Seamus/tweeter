// AI-assisted: see AI-ATTRIBUTION.md
import { AuthToken, FakeData, User } from "tweeter-shared";
import { AuthorizationService } from "./AuthorizationService";
import { ForbiddenError } from "./ServiceError";

export class FollowService {
  constructor(private readonly authorization: AuthorizationService) {}

  public async loadMoreFollowers(authToken: AuthToken, userAlias: string, pageSize: number,
    lastFollower: User | null): Promise<[User[], boolean]> {
    await this.authorization.authorize(authToken);
    return FakeData.instance.getPageOfUsers(lastFollower, pageSize, userAlias);
  }

  public async loadMoreFollowees(authToken: AuthToken, userAlias: string, pageSize: number,
    lastFollowee: User | null): Promise<[User[], boolean]> {
    await this.authorization.authorize(authToken);
    return FakeData.instance.getPageOfUsers(lastFollowee, pageSize, userAlias);
  }

  public async getIsFollowerStatus(authToken: AuthToken, user: User, _selectedUser: User): Promise<boolean> {
    const actor = await this.authorization.authorize(authToken);
    if (user.alias !== actor) throw new ForbiddenError();
    return FakeData.instance.isFollower();
  }

  public async getFollowerCount(authToken: AuthToken, user: User): Promise<number> {
    await this.authorization.authorize(authToken);
    return FakeData.instance.getFollowerCount(user.alias);
  }

  public async getFolloweeCount(authToken: AuthToken, user: User): Promise<number> {
    await this.authorization.authorize(authToken);
    return FakeData.instance.getFolloweeCount(user.alias);
  }

  // Dummy follow operations return the selected user's counts without persisting a relationship.
  public async follow(authToken: AuthToken, user: User): Promise<[followerCount: number, followeeCount: number]> {
    await this.authorization.authorize(authToken);
    return [await FakeData.instance.getFollowerCount(user.alias), await FakeData.instance.getFolloweeCount(user.alias)];
  }

  public async unfollow(authToken: AuthToken, user: User): Promise<[followerCount: number, followeeCount: number]> {
    await this.authorization.authorize(authToken);
    return [await FakeData.instance.getFollowerCount(user.alias), await FakeData.instance.getFolloweeCount(user.alias)];
  }
}
