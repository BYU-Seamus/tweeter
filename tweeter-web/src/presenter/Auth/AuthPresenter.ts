import { User, AuthToken } from "tweeter-shared";
import { UserService } from "../../model.service/UserService";
import { NavigationObserver, Observer, Presenter } from "../Presenter";

export interface AuthObserver extends Observer, NavigationObserver {
  setLoading: (loading: boolean) => void;
  updateUserInfo: (currentUser: User, displayedUser: User | null, authToken: AuthToken, remember: boolean) => void;
  navigate: (path: string) => void;
}

export abstract class AuthPresenter<O extends AuthObserver = AuthObserver> extends Presenter<O> {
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
    await this.doFailureReportingOperation(async () => {
      this.observer.setLoading(true);

      const [user, authToken] = await doAuthentication();

      this.observer.updateUserInfo(user, user, authToken, rememberMe);

      this.observer.navigate(navigateTo(user));
    }, operationDescription, () => {
      this.observer.setLoading(false);
    });
  }

  protected get userService(): UserService {
    return this._userService;
  }
}
