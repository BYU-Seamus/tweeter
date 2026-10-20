import { User, AuthToken } from "tweeter-shared";
import { UserService } from "../../model.service/UserService";
import { NavigationObserver, Observer, Presenter } from "../Presenter";
import { LoadingObserver, LoadingPresenter } from "../LoadingPresenter";

export interface AuthObserver extends Observer, NavigationObserver, LoadingObserver {
  updateUserInfo: (currentUser: User, displayedUser: User | null, authToken: AuthToken, remember: boolean) => void;
  navigate: (path: string) => void;
}

export abstract class AuthPresenter<O extends AuthObserver = AuthObserver> extends LoadingPresenter<O> {
  private _userService: UserService;

  public constructor(
    observer: O
  ) {
    super(observer);
    this._userService = new UserService();
  }

  protected async doAuthenticationOperation(
    doAuthentication: () => Promise<[User, AuthToken]>,
    navigateTo: (user: User) => string,
    operationDescription: string,
    rememberMe: boolean,
  ) {
    await this.doLoadingOperation(async () => {
      const [user, authToken] = await doAuthentication();

      this.observer.updateUserInfo(user, user, authToken, rememberMe);

      this.observer.navigate(navigateTo(user));
    }, operationDescription);
  }

  protected get userService(): UserService {
    return this._userService;
  }
}
