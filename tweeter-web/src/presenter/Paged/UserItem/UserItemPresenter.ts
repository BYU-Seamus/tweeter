import { AuthToken, User } from "tweeter-shared";
import { UserService } from "../../../model.service/UserService";
import { FollowService } from "../../../model.service/FollowService";

export interface UserItemObserver {
  addItems: (items: User[]) => void;
  displayErrorMessage: (message: string) => void;
}

export abstract class UserItemPresenter {
  static readonly PAGE_SIZE = 10;

  private userService: UserService;
  private _followService: FollowService;
  private _observer: UserItemObserver;
  private _hasMoreItems: boolean = true;
  private _lastItem: User | null = null;

  public constructor(observer: UserItemObserver) {
    this._observer = observer;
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
  protected get observer() {
    return this._observer;
  }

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
