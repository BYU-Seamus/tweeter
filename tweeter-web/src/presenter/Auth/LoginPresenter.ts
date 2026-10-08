import { UserService } from "../../model.service/UserService";
import { AuthObserver, AuthPresenter } from "./AuthPresenter";

export class LoginPresenter extends AuthPresenter {
  public constructor(
    observer: AuthObserver
  ) {
    super(observer);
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
}
