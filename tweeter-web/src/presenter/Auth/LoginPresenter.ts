import { User } from "tweeter-shared";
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
    await this.doAuthenticationOperation(async () => {
      return await this.userService.login(alias, password);
    }, (user: User) => {
      return !!originalUrl ? originalUrl : `/feed/${user.alias}`;
    }, "log user in", rememberMe);
  }
}
