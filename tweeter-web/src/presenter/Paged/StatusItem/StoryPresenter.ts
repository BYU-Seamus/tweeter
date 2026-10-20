import { AuthToken } from "tweeter-shared";
import { StatusItemPresenter } from "./StatusItemPresenter";

export class StoryPresenter extends StatusItemPresenter {
  protected async loadMore(authToken: AuthToken, userAlias: string) {
    return await this.itemService.loadMoreStoryItems(
      authToken,
      userAlias,
      StatusItemPresenter.PAGE_SIZE,
      this.lastItem
    );
  }
  protected getLoadMoreDescription() { return "load stories"; }
}
