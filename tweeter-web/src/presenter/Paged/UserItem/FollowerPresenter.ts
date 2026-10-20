import { AuthToken } from "tweeter-shared";
import { UserItemPresenter } from "./UserItemPresenter";

export class FollowerPresenter extends UserItemPresenter {
  protected async loadMore(authToken: AuthToken, userAlias: string) {
    return await this.itemService.loadMoreFollowers(
      authToken,
      userAlias,
      UserItemPresenter.PAGE_SIZE,
      this.lastItem
    );
  }
  protected getLoadMoreDescription() { return "load followers"; }
}
