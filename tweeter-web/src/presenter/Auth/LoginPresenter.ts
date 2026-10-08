import { UserService } from "../../model.service/UserService";
import { AuthObserver } from "./AuthPresenter";

export class LoginPresenter {
  private observer: AuthObserver;
  private userService: UserService;

  private _isLoading = false;

  public constructor(
    observer: AuthObserver
  ) {
    this.observer = observer;
    this.userService = new UserService();
  }

  public async login(
    alias: string,
    password: string,
    rememberMe: boolean,
    originalUrl?: string,
  ) {
    try {
      this.isLoading = true;

      const [user, authToken] = await this.userService.login(alias, password);

      this.observer.updateUserInfo(user, user, authToken, rememberMe);

      if (!!originalUrl) {
        this.observer.navigate(originalUrl);
      } else {
        this.observer.navigate(`/feed/${user.alias}`);
      }
    } catch (error) {
      this.observer.displayErrorMessage(
        `Failed to log user in because of exception: ${error}`
      );
    } finally {
      this.isLoading = false;
    }
  }

  public get isLoading() {
    return this._isLoading;
  }
  private set isLoading(value) {
    this._isLoading = value;
  }
}
