// AI-assisted: see AI-ATTRIBUTION.md
import { AuthToken, FakeData, Status } from "tweeter-shared";

export class StatusService {
  public async loadMoreFeedItems(authToken: AuthToken, userAlias: string,
    pageSize: number, lastItem: Status | null): Promise<[Status[], boolean]> {
    return FakeData.instance.getPageOfStatuses(lastItem, pageSize);
  }

  public async loadMoreStoryItems(authToken: AuthToken, userAlias: string,
    pageSize: number, lastItem: Status | null): Promise<[Status[], boolean]> {
    return FakeData.instance.getPageOfStatuses(lastItem, pageSize);
  }

  public async postStatus(authToken: AuthToken, newStatus: Status): Promise<void> {
    // M3 acknowledges the post; persistence and fan-out belong to later milestones.
  }
}
