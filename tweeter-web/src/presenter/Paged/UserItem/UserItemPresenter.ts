import { AuthToken, User } from "tweeter-shared";
import { UserService } from "../../../model.service/UserService";
import { FollowService } from "../../../model.service/FollowService";
import { Observer, Presenter } from "../../Presenter";

export interface UserItemObserver extends Observer {
  addItems: (items: User[]) => void;
}

export abstract class UserItemPresenter extends Presenter<UserItemObserver> {
  static readonly PAGE_SIZE = 10;

  private userService: UserService;
  private _followService: FollowService;
  private _hasMoreItems: boolean = true;
  private _lastItem: User | null = null;

  public constructor(observer: UserItemObserver) {
    super(observer);
    this.userService = new UserService();
    this._followService = new FollowService();
  }

  public reset() {
    this.hasMoreItems = true;
    this.lastItem = null;
  }

  public async getUser(
    authToken: AuthToken,
    alias: string
  ): Promise<User | null> {
    return await this.userService.getUser(authToken, alias);
  };

  public abstract loadMoreItems(authToken: AuthToken, userAlias: string): void;

  // ----[ getters and setters ]---- //
  public get hasMoreItems(): boolean {
    return this._hasMoreItems;
  }

  protected set hasMoreItems(value: boolean) {
    this._hasMoreItems = value;
  }

  public get lastItem(): User | null {
    return this._lastItem;
  }

  protected set lastItem(value: User | null) {
    this._lastItem = value;
  }

  public get followService(): FollowService {
    return this._followService;
  }

}
