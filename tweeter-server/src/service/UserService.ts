// AI-assisted: see AI-ATTRIBUTION.md
import { AuthToken, FakeData, User } from "tweeter-shared";

export class UserService {
  public async getUser(authToken: AuthToken, alias: string): Promise<User | null> {
    return FakeData.instance.findUserByAlias(alias);
  }

  public async register(firstName: string, lastName: string, alias: string,
    password: string, imageStringBase64: string, imageFileExtension: string,
  ): Promise<[User, AuthToken]> {
    return this.login(alias, password);
  }

  public async login(alias: string, password: string): Promise<[User, AuthToken]> {
    const user = FakeData.instance.firstUser;
    if (!user) { throw new Error("No dummy user available"); }
    return [user, FakeData.instance.authToken];
  }

  public async logout(authToken: AuthToken): Promise<void> {
    // M3 has no persistent sessions. M4A will invalidate the stored token here.
  }
}
