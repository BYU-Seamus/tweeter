// AI-assisted: see AI-ATTRIBUTION.md
import {
  AuthResponse, AuthToken, AuthenticatedRequest, Endpoints, LoginRequest,
  RegisterRequest, TweeterResponse, User, UserRequest, UserResponse,
} from "tweeter-shared";
import { ClientCommunicator } from "./ClientCommunicator";
import { getServerUrl } from "./ServerConfig";

export class ServerFacade {
  public constructor(private readonly communicator = new ClientCommunicator(getServerUrl())) {}

  public async login(request: LoginRequest): Promise<[User, AuthToken]> {
    const response = await this.communicator.doPost<LoginRequest, AuthResponse>(request, Endpoints.login);
    return [User.fromDto(response.user), AuthToken.fromDto(response.authToken)];
  }

  public async register(request: RegisterRequest): Promise<[User, AuthToken]> {
    const response = await this.communicator.doPost<RegisterRequest, AuthResponse>(request, Endpoints.register);
    return [User.fromDto(response.user), AuthToken.fromDto(response.authToken)];
  }

  public async logout(request: AuthenticatedRequest): Promise<void> {
    await this.communicator.doPost<AuthenticatedRequest, TweeterResponse>(request, Endpoints.logout);
  }

  public async getUser(request: UserRequest): Promise<User | null> {
    const response = await this.communicator.doPost<UserRequest, UserResponse>(request, Endpoints.getUser);
    return response.user === null ? null : User.fromDto(response.user);
  }
}
