// AI-assisted: see AI-ATTRIBUTION.md
import { AuthToken, FakeData, Status } from "tweeter-shared";
import { AuthorizationService } from "./AuthorizationService";
import { ForbiddenError } from "./ServiceError";

export class StatusService {
  constructor(private readonly authorization: AuthorizationService) {}

  public async loadMoreFeedItems(authToken: AuthToken, userAlias: string, pageSize: number,
    lastItem: Status | null): Promise<[Status[], boolean]> {
    const actor = await this.authorization.authorize(authToken);
    if (userAlias !== actor) throw new ForbiddenError();
    return FakeData.instance.getPageOfStatuses(lastItem, pageSize);
  }

  public async loadMoreStoryItems(authToken: AuthToken, _userAlias: string, pageSize: number,
    lastItem: Status | null): Promise<[Status[], boolean]> {
    await this.authorization.authorize(authToken);
    return FakeData.instance.getPageOfStatuses(lastItem, pageSize);
  }

  // Accept the post without persisting it, matching the existing dummy behavior.
  public async postStatus(authToken: AuthToken, newStatus: Status): Promise<void> {
    const actor = await this.authorization.authorize(authToken);
    if (newStatus.user.alias !== actor) throw new ForbiddenError();
  }
}
