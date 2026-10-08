import { NavigateFunction } from "react-router-dom";
import { UserService } from "../model.service/UserService";
import { AuthToken, User } from "tweeter-shared";

export interface UserNavigationObserver {
  setDisplayedUser: (user: User) => void
  navigate: NavigateFunction;
  displayErrorMessage: (message: string, bootstrapClasses?: string | undefined) => string
}

export class UserNavigationPresenter {
  private observer: UserNavigationObserver;
  private userService: UserService;

  public constructor(
    observer: UserNavigationObserver
  ) {
    this.observer = observer;
    this.userService = new UserService();
  }

  public async navigateToUser(
    path: string,
    authToken: AuthToken,
    displayedUser: User,
  ) {
    try {
      const alias = this.extractAlias(path);
      const featurePath = this.extractFeaturePath(path);

      const toUser = await this.userService.getUser(authToken, alias);

      if (toUser) {
        if (!toUser.equals(displayedUser)) {
          this.observer.setDisplayedUser(toUser);

          this.observer.navigate(`${featurePath}/${toUser.alias}`);
        }
      }
    } catch (error) {
      this.observer.displayErrorMessage(
        `Failed to get user because of exception: ${error}`,
      );
    }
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
