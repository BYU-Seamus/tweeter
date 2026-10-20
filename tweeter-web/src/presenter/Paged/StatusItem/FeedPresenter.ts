import { AuthToken } from "tweeter-shared";
import { StatusItemPresenter } from "./StatusItemPresenter";

export class FeedPresenter extends StatusItemPresenter {
  protected async loadMore(authToken: AuthToken, userAlias: string) {
    return await this.itemService.loadMoreFeedItems(
      authToken,
      userAlias,
      StatusItemPresenter.PAGE_SIZE,
      this.lastItem
    );
  }
  protected getLoadMoreDescription() { return "load feed"; }
}
