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
    const index = value.indexOf("@");
    return value.substring(index);
  }

  private extractFeaturePath(value: string): string {
    const path = value.match(/\/\/[^\/]+(\/[a-zA-Z+\-]+)\//);

    if (path === null || path[1] === undefined)
      throw new Error("Malformed URL");

    return path[1];
  }



}
