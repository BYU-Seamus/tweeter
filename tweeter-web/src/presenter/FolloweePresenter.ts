import { AuthToken } from "tweeter-shared";
import { FollowService } from "../model.service/FollowService";
import { UserItemObserver, UserItemPresenter } from "./UserItemPresenter";


export class FolloweePresenter extends UserItemPresenter {
  public async loadMoreItems(authToken: AuthToken, userAlias: string) {
    try {
      const [newItems, hasMore] = await this.followService.loadMoreFollowees(
        authToken,
        userAlias,
        UserItemPresenter.PAGE_SIZE,
        this.lastItem
      );

      this.hasMoreItems = hasMore;
      this.lastItem = newItems.length > 0 ? newItems[newItems.length - 1] : null;
      this.observer.addItems(newItems); // NOTE: this is subject (presenter) "notifying" the observer (view).
    } catch (error) {
      this.observer.displayErrorMessage(
        `Failed to load followees because of exception: ${error}`,
      );
    }
  };
}
