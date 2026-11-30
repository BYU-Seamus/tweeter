// AI-assisted: see AI-ATTRIBUTION.md
import { AuthToken } from "tweeter-shared";
import { UserService } from "../../model.service/UserService";
import { ApiError } from "../../network/ClientCommunicator";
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
      try {
        await this.userService.logout(authToken);
        this.observer.clearUserInfo();
        this.observer.navigate("/login");
      } catch (error) {
        if (!(error instanceof ApiError) || error.statusCode !== 401) throw error;
        this.observer.clearUserInfo();
        this.observer.navigate("/login");
      }
    }, "log user out", () => {
      this.observer.deleteMessage(loggingOutMessageId);
    });
  }
}
