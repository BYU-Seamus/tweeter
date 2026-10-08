import { NavigateFunction } from "react-router-dom";
import { User, AuthToken } from "tweeter-shared";
import { UserService } from "../../model.service/UserService";

export interface AuthObserver {
  updateUserInfo: (currentUser: User, displayedUser: User | null, authToken: AuthToken, remember: boolean) => void;
  displayErrorMessage: (message: string, bootstrapClasses?: string | undefined) => string;
  navigate: NavigateFunction;
}

export abstract class AuthPresenter {
  private _observer: AuthObserver;
  private _userService: UserService;

  private _isLoading: boolean = true;

  public constructor(
    observer: AuthObserver
  ) {
    this._observer = observer;
    this._userService = new UserService();
  }

  public get isLoading(): boolean {
    return this._isLoading;
  }
  protected set isLoading(value: boolean) {
    this._isLoading = value;
  }
  protected get userService(): UserService {
    return this._userService;
  }
  protected get observer(): AuthObserver {
    return this._observer;
  }
}
