import { AuthToken } from "tweeter-shared";
import { UserService } from "../../model.service/UserService";

export interface AppNavbarObserver {
  navigate: (path: string) => void;
  clearUserInfo: () => void;
  displayErrorMessage: (message: string, bootstrapClasses?: string | undefined) => string;
  displayInfoMessage: (message: string, duration: number, bootstrapClasses?: string | undefined) => string;
  deleteMessage: (messageId: string) => void;
}

export class AppNavbarPresenter {
  private observer: AppNavbarObserver;
  private userService: UserService;

  public constructor(
    observer: AppNavbarObserver
  ) {
    this.observer = observer;
    this.userService = new UserService();
  }

  public async logOut(
    authToken: AuthToken
  ) {
    const loggingOutMessageId = this.observer.displayInfoMessage("Logging Out...", 0);

    try {
      await this.userService.logout(authToken);

      this.observer.deleteMessage(loggingOutMessageId);
      this.observer.clearUserInfo();
      this.observer.navigate("/login");
    } catch (error) {
      this.observer.displayErrorMessage(
        `Failed to log user out because of exception: ${error}`,
      );
    }

  }
}
