import { AuthToken, User } from "tweeter-shared";
import { FollowService } from "../model.service/FollowService";
import { UserService } from "../model.service/UserService";
import { UserItemObserver, UserItemPresenter } from "./UserItemPresenter";

export const PAGE_SIZE = 10;

export class FolloweePresenter extends UserItemPresenter {
  private followService: FollowService;


  public constructor(
    observer: UserItemObserver
  ) {
    super(observer)
    this.followService = new FollowService();
  }

  public async loadMoreItems(authToken: AuthToken, userAlias: string) {
    try {
      const [newItems, hasMore] = await this.followService.loadMoreFollowees(
        authToken,
        userAlias,
        PAGE_SIZE,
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
