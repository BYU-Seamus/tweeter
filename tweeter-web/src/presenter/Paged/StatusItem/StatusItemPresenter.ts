import { AuthToken, Status, User } from "tweeter-shared";
import { UserService } from "../../../model.service/UserService";
import { StatusService } from "../../../model.service/StatusService";

export interface StatusItemObserver {
  addItems: (newItems: Status[]) => void;
  displayErrorMessage: (message: string) => void;
}

export abstract class StatusItemPresenter {
  static readonly PAGE_SIZE = 10;

  private userService: UserService;
  private _statusService: StatusService;
  private _observer: StatusItemObserver;

  private _hasMoreItems: boolean = true;
  private _lastItem: Status | null = null;
  public constructor(
    observer: StatusItemObserver
  ) {
    this._observer = observer;
    this.userService = new UserService();
    this._statusService = new StatusService();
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
  protected get lastItem(): Status | null {
    return this._lastItem;
  }
  protected set lastItem(value: Status | null) {
    this._lastItem = value;
  }
  protected get observer(): StatusItemObserver {
    return this._observer;
  }
  protected get statusService(): StatusService {
    return this._statusService;
  }
}
