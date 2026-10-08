import { NavigateFunction } from "react-router-dom";
import { User, AuthToken } from "tweeter-shared";
import { UserService } from "../../model.service/UserService";

export interface AuthObserver {
  setLoading: (loading: boolean) => void;
  updateUserInfo: (currentUser: User, displayedUser: User | null, authToken: AuthToken, remember: boolean) => void;
  displayErrorMessage: (message: string, bootstrapClasses?: string | undefined) => string;
  navigate: NavigateFunction;
}

export abstract class AuthPresenter<TObserver extends AuthObserver = AuthObserver> {
  private _observer: TObserver;
  private _userService: UserService;

  public constructor(
    observer: TObserver
  ) {
    this._observer = observer;
    this._userService = new UserService();
  }

  protected get userService(): UserService {
    return this._userService;
  }
  protected get observer(): TObserver {
    return this._observer;
  }
}
