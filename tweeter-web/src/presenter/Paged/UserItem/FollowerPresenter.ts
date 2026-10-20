import { AuthToken } from "tweeter-shared";
import { UserItemPresenter } from "./UserItemPresenter";

export class FollowerPresenter extends UserItemPresenter {
  public async loadMoreItems(authToken: AuthToken, userAlias: string) {
    this.doFailureReportingOperation(async () => {
      const [newItems, hasMore] = await this.followService.loadMoreFollowers(
        authToken,
        userAlias,
        UserItemPresenter.PAGE_SIZE,
        this.lastItem
      );

      this.hasMoreItems = hasMore;
      this.lastItem = newItems.length > 0 ? newItems[newItems.length - 1] : null;
      this.observer.addItems(newItems); // NOTE: this is subject (presenter) "notifying" the observer (view).
    }, "load followers");
  };
}
