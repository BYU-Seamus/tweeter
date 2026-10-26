import { AuthToken } from "tweeter-shared";
import { UserService } from "../../model.service/UserService";
import { MessageObserver, NavigationObserver, Presenter } from "../Presenter";

export interface AppNavbarObserver extends MessageObserver, NavigationObserver {
  clearUserInfo: () => void;
}

export class AppNavbarPresenter extends Presenter<AppNavbarObserver> {
  private _userService: UserService;

  public constructor(
    observer: AppNavbarObserver
  ) {
    super(observer);
    this._userService = new UserService();
  }

  public get userService() {
    return this._userService;
  }

  public async logOut(
    authToken: AuthToken
  ) {
    const loggingOutMessageId = this.observer.displayInfoMessage("Logging Out...", 0);

    await this.doFailureReportingOperation(async () => {
      await this.userService.logout(authToken);

      this.observer.deleteMessage(loggingOutMessageId);
      this.observer.clearUserInfo();
      this.observer.navigate("/login");
    }, "log user out");
  }
}
