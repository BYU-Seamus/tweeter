// AI-assisted: see AI-ATTRIBUTION.md
import { Buffer } from "buffer";
import { User, AuthToken, Dto } from "tweeter-shared";
import { Service } from "./Service";
import { ServerFacade } from "../network/ServerFacade";

export class UserService implements Service {
  public constructor(private readonly server = new ServerFacade()) {}

  public async getUser(authToken: AuthToken, alias: string): Promise<User | null> {
    return this.server.getUser({ authToken: Dto.token(authToken), alias });
  }

  public async register(firstName: string, lastName: string, alias: string, password: string,
    userImageBytes: Uint8Array, imageFileExtension: string): Promise<[User, AuthToken]> {
    return this.server.register({ firstName, lastName, alias, password,
      imageStringBase64: Buffer.from(userImageBytes).toString("base64"), imageFileExtension });
  }

  public async login(alias: string, password: string): Promise<[User, AuthToken]> {
    return this.server.login({ alias, password });
  }

  public async logout(authToken: AuthToken): Promise<void> {
    await this.server.logout({ authToken: Dto.token(authToken) });
  }
}
