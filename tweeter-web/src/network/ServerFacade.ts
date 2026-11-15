// AI-assisted: see AI-ATTRIBUTION.md
import {
  AuthResponse, AuthToken, AuthenticatedRequest, Endpoints, LoginRequest,
  RegisterRequest, TweeterResponse, User, UserRequest, UserResponse,
  Status, StatusDto, PagedStatusRequest, PostStatusRequest,
  CountResponse, FollowResponse, IsFollowerRequest, IsFollowerResponse, PagedResponse, PagedUserRequest, UserDto,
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
  public async loadMoreFollowers(request: PagedUserRequest): Promise<[User[], boolean]> {
    const response = await this.communicator.doPost<PagedUserRequest, PagedResponse<UserDto>>(request, Endpoints.followers);
    return [response.items.map(dto => User.fromDto(dto)), response.hasMore];
  }

  public async loadMoreFollowees(request: PagedUserRequest): Promise<[User[], boolean]> {
    const response = await this.communicator.doPost<PagedUserRequest, PagedResponse<UserDto>>(request, Endpoints.followees);
    return [response.items.map(dto => User.fromDto(dto)), response.hasMore];
  }

  public async getFollowerCount(request: UserRequest): Promise<number> {
    const response = await this.communicator.doPost<UserRequest, CountResponse>(request, Endpoints.followerCount);
    return response.count;
  }

  public async getFolloweeCount(request: UserRequest): Promise<number> {
    const response = await this.communicator.doPost<UserRequest, CountResponse>(request, Endpoints.followeeCount);
    return response.count;
  }

  public async getIsFollowerStatus(request: IsFollowerRequest): Promise<boolean> {
    const response = await this.communicator.doPost<IsFollowerRequest, IsFollowerResponse>(request, Endpoints.isFollower);
    return response.isFollower;
  }

  public async follow(request: UserRequest): Promise<[number, number]> {
    const response = await this.communicator.doPost<UserRequest, FollowResponse>(request, Endpoints.follow);
    return [response.followerCount, response.followeeCount];
  }

  public async unfollow(request: UserRequest): Promise<[number, number]> {
    const response = await this.communicator.doPost<UserRequest, FollowResponse>(request, Endpoints.unfollow);
    return [response.followerCount, response.followeeCount];
  }

  public async loadMoreFeedItems(request: PagedStatusRequest): Promise<[Status[], boolean]> {
    const response = await this.communicator.doPost<PagedStatusRequest, PagedResponse<StatusDto>>(request, Endpoints.feed);
    return [response.items.map(dto => Status.fromDto(dto)), response.hasMore];
  }

  public async loadMoreStoryItems(request: PagedStatusRequest): Promise<[Status[], boolean]> {
    const response = await this.communicator.doPost<PagedStatusRequest, PagedResponse<StatusDto>>(request, Endpoints.story);
    return [response.items.map(dto => Status.fromDto(dto)), response.hasMore];
  }

  public async postStatus(request: PostStatusRequest): Promise<void> {
    await this.communicator.doPost<PostStatusRequest, TweeterResponse>(request, Endpoints.postStatus);
  }
}
