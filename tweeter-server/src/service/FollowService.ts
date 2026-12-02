// AI-assisted: see AI-ATTRIBUTION.md
import { AuthToken, Dto, User } from "tweeter-shared";
import { DAOFactory } from "../dao/DAOFactory";
import { ConflictError, StorageError } from "../dao/Errors";
import { AuthorizationService, Clock } from "./AuthorizationService";
import { ForbiddenError, ServiceError } from "./ServiceError";

export class FollowService {
  constructor(private readonly factory: DAOFactory, private readonly authorization: AuthorizationService,
    private readonly clock: Clock = Date.now) {}

  public loadMoreFollowers(authToken: AuthToken, userAlias: string, pageSize: number,
    lastFollower: User | null): Promise<[User[], boolean]> {
    return this.page(authToken, userAlias, pageSize, lastFollower, "followers");
  }

  public loadMoreFollowees(authToken: AuthToken, userAlias: string, pageSize: number,
    lastFollowee: User | null): Promise<[User[], boolean]> {
    return this.page(authToken, userAlias, pageSize, lastFollowee, "followees");
  }

  private async page(authToken: AuthToken, alias: string, limit: number, lastUser: User | null,
    direction: "followers" | "followees"): Promise<[User[], boolean]> {
    await this.authorization.authorize(authToken);
    if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100) {
      throw new ServiceError(400, "pageSize must be between 1 and 100");
    }
    await this.requireUser(alias);
    const page = await this.factory.follows()[direction](alias, { limit, afterAlias: lastUser?.alias ?? null });
    if (!page.items.length && page.cursor !== null) throw new StorageError("Relationship page has no continuation item");
    // Never filter missing profiles: doing so could lose the exact continuation
    // position. Account deletion is not supported; an orphan edge is a storage error.
    const users = await Promise.all(page.items.map(async edge => {
      const otherAlias = direction === "followers" ? edge.followerAlias : edge.followeeAlias;
      const record = await this.factory.users().get(otherAlias);
      if (!record) throw new StorageError("Relationship references a missing account");
      return Dto.toUser(record.profile);
    }));
    return [users, page.cursor !== null];
  }

  public async getIsFollowerStatus(authToken: AuthToken, user: User, selectedUser: User): Promise<boolean> {
    const actor = await this.authorization.authorize(authToken);
    if (user.alias !== actor) throw new ForbiddenError();
    return await this.factory.follows().get(actor, selectedUser.alias) !== null;
  }

  public async getFollowerCount(authToken: AuthToken, user: User): Promise<number> {
    await this.authorization.authorize(authToken);
    return (await this.requireUser(user.alias)).followerCount;
  }

  public async getFolloweeCount(authToken: AuthToken, user: User): Promise<number> {
    await this.authorization.authorize(authToken);
    return (await this.requireUser(user.alias)).followeeCount;
  }

  public follow(authToken: AuthToken, user: User): Promise<[followerCount: number, followeeCount: number]> {
    return this.change(authToken, user.alias, true);
  }

  public unfollow(authToken: AuthToken, user: User): Promise<[followerCount: number, followeeCount: number]> {
    return this.change(authToken, user.alias, false);
  }

  private async change(authToken: AuthToken, target: string, follow: boolean): Promise<[number, number]> {
    const actor = await this.authorization.authorize(authToken);
    if (actor === target) throw new ServiceError(400, "Cannot follow or unfollow yourself.");
    await Promise.all([this.requireUser(actor), this.requireUser(target)]);
    try {
      if (follow) await this.factory.follows().follow({ followerAlias: actor, followeeAlias: target, createdAt: this.clock() });
      else await this.factory.follows().unfollow(actor, target);
    } catch (error) {
      if (error instanceof ConflictError) throw new ServiceError(409, follow
        ? "Already following this user, or the accounts changed. Refresh and try again."
        : "Not following this user, or the accounts changed. Refresh and try again.");
      throw error;
    }
    // A consistent account read after the transaction supplies the displayed
    // target's counters, in the existing tuple order, without another auth refresh.
    const selected = await this.requireUser(target);
    return [selected.followerCount, selected.followeeCount];
  }

  private async requireUser(alias: string) {
    const record = await this.factory.users().get(alias);
    if (!record) throw new ServiceError(404, "User not found.");
    return record;
  }
}
