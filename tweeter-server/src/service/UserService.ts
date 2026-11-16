// AI-assisted: see AI-ATTRIBUTION.md
import { FakeData, User, AuthToken, RegisterRequest } from "tweeter-shared";

export class UserService {
  public async login(_alias: string, _password: string): Promise<[User, AuthToken]> {
    const user = FakeData.instance.firstUser;
    if (!user) throw new Error("No user available");
    return [user, FakeData.instance.authToken];
  }
  public async register(request: RegisterRequest): Promise<[User, AuthToken]> {
    return this.login(request.alias, request.password);
  }
  public async logout(_authToken: AuthToken): Promise<void> {}
  public async getUser(_authToken: AuthToken, alias: string): Promise<User | null> {
    return FakeData.instance.findUserByAlias(alias);
  }
}
