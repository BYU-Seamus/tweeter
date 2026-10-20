import { User } from "tweeter-shared";
import { FollowService } from "../../../model.service/FollowService";
import { PagedItemObserver, PagedItemPresenter } from "../PagedItemPresenter";

export abstract class UserItemPresenter extends PagedItemPresenter<User> {
  private _followService: FollowService;

  public constructor(observer: PagedItemObserver<User>) {
    super(observer);
    this._followService = new FollowService();
  }

  public get followService(): FollowService {
    return this._followService;
  }
}
