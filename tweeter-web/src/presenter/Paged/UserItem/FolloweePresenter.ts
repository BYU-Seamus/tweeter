import { AuthToken } from "tweeter-shared";
import { UserItemPresenter } from "./UserItemPresenter";

export class FolloweePresenter extends UserItemPresenter {
  protected async loadMore(authToken: AuthToken, userAlias: string) {
    return await this.itemService.loadMoreFollowees(
      authToken,
      userAlias,
      UserItemPresenter.PAGE_SIZE,
      this.lastItem
    );
  }
  protected getLoadMoreDescription() { return "load followees"; }
}
