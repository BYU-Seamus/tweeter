// AI-assisted: see AI-ATTRIBUTION.md
import { AuthToken, Dto, Status } from "tweeter-shared";
import { Service } from "./Service";
import { ServerFacade } from "../network/ServerFacade";

export class StatusService implements Service {
  public constructor(private readonly server = new ServerFacade()) {}

  public async loadMoreFeedItems(authToken: AuthToken, userAlias: string, pageSize: number,
    lastItem: Status | null): Promise<[Status[], boolean]> {
    return this.server.loadMoreFeedItems({ authToken: Dto.token(authToken), userAlias, pageSize,
      lastItem: lastItem ? Dto.status(lastItem) : null });
  }

  public async loadMoreStoryItems(authToken: AuthToken, userAlias: string, pageSize: number,
    lastItem: Status | null): Promise<[Status[], boolean]> {
    return this.server.loadMoreStoryItems({ authToken: Dto.token(authToken), userAlias, pageSize,
      lastItem: lastItem ? Dto.status(lastItem) : null });
  }

  public async postStatus(authToken: AuthToken, newStatus: Status): Promise<void> {
    await this.server.postStatus({ authToken: Dto.token(authToken), newStatus: Dto.status(newStatus) });
  }
}
