import { AuthToken, Status, User } from "tweeter-shared";
import { Observer, Presenter } from "../Presenter";
import { UserService } from "../../model.service/UserService";

export interface PagedItemObserver<T> extends Observer {
  addItems: (items: T[]) => void;
}

export abstract class PagedItemPresenter<T extends User|Status> extends Presenter<PagedItemObserver<T>> {
  static readonly PAGE_SIZE = 10;

  private _userService: UserService;
  private _hasMoreItems: boolean = true;
  private _lastItem: T | null = null;

  public constructor(observer: PagedItemObserver<T>) {
    super(observer);
    this._userService = new UserService();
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
  }

  public abstract loadMoreItems(authToken: AuthToken, userAlias: string): void;

  public get hasMoreItems(): boolean {
    return this._hasMoreItems;
  }
  protected set hasMoreItems(value: boolean) {
    this._hasMoreItems = value;
  }
  protected get lastItem(): T | null {
    return this._lastItem;
  }
  protected set lastItem(value: T | null) {
    this._lastItem = value;
  }
  protected get userService(): UserService {
    return this._userService;
  }
}
