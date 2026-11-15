// AI-assisted: see AI-ATTRIBUTION.md
import { ServerFacade } from "../network/ServerFacade";
import { AuthToken, User } from "tweeter-shared";
import { Service } from "./Service";

export class FollowService implements Service {
  public constructor(private readonly serverFacade = new ServerFacade()) {}

  public async loadMoreFollowers(
    authToken: AuthToken,
    userAlias: string,
    pageSize: number,
    lastFollower: User | null
  ): Promise<[User[], boolean]> {
    return this.serverFacade.loadMoreFollowers({ authToken: authToken.dto, userAlias, pageSize, lastItem: lastFollower?.dto ?? null });
  }

  public async loadMoreFollowees(
    authToken: AuthToken,
    userAlias: string,
    pageSize: number,
    lastFollowee: User | null
  ): Promise<[User[], boolean]> {
    return this.serverFacade.loadMoreFollowees({ authToken: authToken.dto, userAlias, pageSize, lastItem: lastFollowee?.dto ?? null });
  }

  public async getIsFollowerStatus(
    authToken: AuthToken,
    user: User,
    selectedUser: User,
  ): Promise<boolean> {
    return this.serverFacade.getIsFollowerStatus({ authToken: authToken.dto, followerAlias: user.alias, userAlias: selectedUser.alias });
  }

  public async getFolloweeCount(
    authToken: AuthToken,
    user: User,
  ): Promise<number> {
    return this.serverFacade.getFolloweeCount({ authToken: authToken.dto, userAlias: user.alias });
  }

  public async getFollowerCount(
    authToken: AuthToken,
    user: User,
  ): Promise<number> {
    return this.serverFacade.getFollowerCount({ authToken: authToken.dto, userAlias: user.alias });
  }

  public async follow(
    authToken: AuthToken,
    userToFollow: User,
  ): Promise<[followerCount: number, followeeCount: number]> {
    return this.serverFacade.follow({ authToken: authToken.dto, userAlias: userToFollow.alias });
  }

  public async unfollow(
    authToken: AuthToken,
    userToUnfollow: User,
  ): Promise<[followerCount: number, followeeCount: number]> {
    return this.serverFacade.unfollow({ authToken: authToken.dto, userAlias: userToUnfollow.alias });
  }

}
