// AI-assisted: see AI-ATTRIBUTION.md
import { ServerFacade } from "../network/ServerFacade";
import { AuthToken, Status } from "tweeter-shared";
import { Service } from "./Service";

export class StatusService implements Service {
  public constructor(private readonly serverFacade = new ServerFacade()) {}

  public async loadMoreFeedItems(
    authToken: AuthToken,
    userAlias: string,
    pageSize: number,
    lastItem: Status | null
  ): Promise<[Status[], boolean]> {
    return this.serverFacade.loadMoreFeedItems({ authToken: authToken.dto, userAlias, pageSize, lastItem: lastItem?.dto ?? null });
  }

  public async loadMoreStoryItems(
    authToken: AuthToken,
    userAlias: string,
    pageSize: number,
    lastItem: Status | null
  ): Promise<[Status[], boolean]> {
    return this.serverFacade.loadMoreStoryItems({ authToken: authToken.dto, userAlias, pageSize, lastItem: lastItem?.dto ?? null });
  }

  public async postStatus(
    authToken: AuthToken,
    newStatus: Status,
  ): Promise<void> {
    await this.serverFacade.postStatus({ authToken: authToken.dto, status: newStatus.dto });
  }
}
