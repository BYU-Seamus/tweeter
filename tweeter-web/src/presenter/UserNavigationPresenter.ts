// AI-assisted: see AI-ATTRIBUTION.md
import { UserService } from "../model.service/UserService";
import { AuthToken, User } from "tweeter-shared";
import { NavigationObserver, Observer, Presenter } from "./Presenter";

export interface UserNavigationObserver extends Observer, NavigationObserver {
  setDisplayedUser: (user: User) => void
}

export class UserNavigationPresenter extends Presenter<UserNavigationObserver> {
  private userService: UserService;

  public constructor(
    observer: UserNavigationObserver
  ) {
    super(observer);
    this.userService = new UserService();
  }

  public async navigateToUser(
    path: string,
    authToken: AuthToken,
    displayedUser: User,
  ) {
    await this.doFailureReportingOperation(async () => {
      const alias = this.extractAlias(path);
      const featurePath = this.extractFeaturePath(path);

      const toUser = await this.userService.getUser(authToken, alias);

      if (toUser) {
        if (!toUser.equals(displayedUser)) {
          this.observer.setDisplayedUser(toUser);

          this.observer.navigate(`${featurePath}/${toUser.alias}`);
        }
      }
    }, "get user");
  }

  private extractAlias(value: string): string {
    const pathname = new URL(value, window.location.origin).pathname;
    const segment = pathname.split("/").filter(Boolean).at(-1);
    if (!segment) throw new Error("Malformed user link");
    return decodeURIComponent(segment);
  }

  private extractFeaturePath(value: string): string {
    if (!value) throw new Error("Malformed user link");
    return "/story";
  }



}
