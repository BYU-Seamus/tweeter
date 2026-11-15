// AI-assisted: see AI-ATTRIBUTION.md
import { ServerFacade } from "../network/ServerFacade";
import { Buffer } from "buffer";
import { User, AuthToken } from "tweeter-shared";
import { Service } from "./Service";

export class UserService implements Service {
  public constructor(private readonly serverFacade = new ServerFacade()) {}

  public async getUser(
    authToken: AuthToken,
    alias: string
  ): Promise<User | null> {
    return this.serverFacade.getUser({ authToken: authToken.dto, userAlias: alias });
  }

  public async register(
    firstName: string,
    lastName: string,
    alias: string,
    password: string,
    userImageBytes: Uint8Array,
    imageFileExtension: string
  ): Promise<[User, AuthToken]> {
    const imageStringBase64 = Buffer.from(userImageBytes).toString("base64");
    return this.serverFacade.register({ firstName, lastName, alias, password,
      imageStringBase64, imageFileExtension });
  }

  public async login(
    alias: string,
    password: string
  ): Promise<[User, AuthToken]> {
    return this.serverFacade.login({ alias, password });
  }

  public async logout(authToken: AuthToken): Promise<void> {
    await this.serverFacade.logout({ authToken: authToken.dto });
  }
}
