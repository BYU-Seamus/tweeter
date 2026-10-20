import { AuthToken, Status, User } from "tweeter-shared";
import { Observer, Presenter } from "../Presenter";
import { UserService } from "../../model.service/UserService";
import { Service } from "../../model.service/Service";

export interface PagedItemObserver<T> extends Observer {
  addItems: (items: T[]) => void;
}

export abstract class PagedItemPresenter<T extends User | Status, U extends Service> extends Presenter<PagedItemObserver<T>> {
  static readonly PAGE_SIZE = 10;

  private _userService: UserService;
  private _itemService: U;
  private _hasMoreItems: boolean = true;
  private _lastItem: T | null = null;

  public constructor(observer: PagedItemObserver<T>) {
    super(observer);
    this._userService = new UserService();
    this._itemService = this.itemServiceFactory();
  }

  protected abstract itemServiceFactory(): U;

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

  public async loadMoreItems(authToken: AuthToken, userAlias: string) {
    await this.doFailureReportingOperation(async () => {
      const [newItems, hasMore] = await this.loadMore(authToken, userAlias);

      this.hasMoreItems = hasMore;
      this.lastItem = newItems.length > 0 ? newItems[newItems.length - 1] : null;
      this.observer.addItems(newItems);
    }, this.getLoadMoreDescription());
  }

  protected abstract loadMore(authToken: AuthToken, userAlias: string): Promise<[T[], boolean]>;
  protected abstract getLoadMoreDescription(): string;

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
  protected get itemService(): U {
    return this._itemService;
  }
}
