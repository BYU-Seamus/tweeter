// AI-assisted: see AI-ATTRIBUTION.md
import { User, AuthToken, Dto, LoginRequest, RegisterRequest, AuthenticatedRequest, GetUserRequest, AuthResponse, GetUserResponse, TweeterResponse } from "tweeter-shared";
import { ClientCommunicator } from "./ClientCommunicator";

declare const process: { env: { VITE_API_URL?: string } };

export class ServerFacade {
  protected readonly communicator: ClientCommunicator;
  public constructor(serverUrl = process.env.VITE_API_URL, communicator?: ClientCommunicator) {
    this.communicator = communicator ?? new ClientCommunicator(serverUrl);
  }
  public async login(request: LoginRequest): Promise<[User, AuthToken]> {
    const response = await this.communicator.doPost<LoginRequest, AuthResponse>(request, "/user/login");
    return [Dto.toUser(response.user), Dto.toToken(response.authToken)];
  }
  public async register(request: RegisterRequest): Promise<[User, AuthToken]> {
    const response = await this.communicator.doPost<RegisterRequest, AuthResponse>(request, "/user/register");
    return [Dto.toUser(response.user), Dto.toToken(response.authToken)];
  }
  public async logout(request: AuthenticatedRequest): Promise<void> {
    await this.communicator.doPost<AuthenticatedRequest, TweeterResponse>(request, "/user/logout");
  }
  public async getUser(request: GetUserRequest): Promise<User | null> {
    const response = await this.communicator.doPost<GetUserRequest, GetUserResponse>(request, "/user/get");
    return response.user === null ? null : Dto.toUser(response.user);
  }
}
