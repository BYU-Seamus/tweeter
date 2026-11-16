// AI-assisted: see AI-ATTRIBUTION.md
import { AuthToken, Dto, User } from "tweeter-shared";
import { Service } from "./Service";
import { ServerFacade } from "../network/ServerFacade";

export class FollowService implements Service {
  public constructor(private readonly server = new ServerFacade()) {}

  public async loadMoreFollowers(authToken: AuthToken, userAlias: string, pageSize: number,
    lastFollower: User | null): Promise<[User[], boolean]> {
    return this.server.loadMoreFollowers({ authToken: Dto.token(authToken), userAlias, pageSize,
      lastUser: lastFollower ? Dto.user(lastFollower) : null });
  }

  public async loadMoreFollowees(authToken: AuthToken, userAlias: string, pageSize: number,
    lastFollowee: User | null): Promise<[User[], boolean]> {
    return this.server.loadMoreFollowees({ authToken: Dto.token(authToken), userAlias, pageSize,
      lastUser: lastFollowee ? Dto.user(lastFollowee) : null });
  }

  public async getIsFollowerStatus(authToken: AuthToken, user: User, selectedUser: User): Promise<boolean> {
    return this.server.getIsFollowerStatus({ authToken: Dto.token(authToken), user: Dto.user(user), selectedUser: Dto.user(selectedUser) });
  }

  public async getFollowerCount(authToken: AuthToken, user: User): Promise<number> {
    return this.server.getFollowerCount({ authToken: Dto.token(authToken), user: Dto.user(user) });
  }

  public async getFolloweeCount(authToken: AuthToken, user: User): Promise<number> {
    return this.server.getFolloweeCount({ authToken: Dto.token(authToken), user: Dto.user(user) });
  }

  public async follow(authToken: AuthToken, userToFollow: User): Promise<[followerCount: number, followeeCount: number]> {
    return this.server.follow({ authToken: Dto.token(authToken), user: Dto.user(userToFollow) });
  }

  public async unfollow(authToken: AuthToken, userToUnfollow: User): Promise<[followerCount: number, followeeCount: number]> {
    return this.server.unfollow({ authToken: Dto.token(authToken), user: Dto.user(userToUnfollow) });
  }
}
