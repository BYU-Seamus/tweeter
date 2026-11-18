// AI-assisted: see AI-ATTRIBUTION.md
import {
  User, AuthToken, Dto, LoginRequest, RegisterRequest, AuthenticatedRequest,
  GetUserRequest, AuthResponse, GetUserResponse, TweeterResponse, UserPageRequest,
  UserPageResponse, FollowUserRequest, IsFollowerRequest, IsFollowerResponse,
  FollowCountResponse, FollowResponse, Status, StatusPageRequest, StatusPageResponse, PostStatusRequest,
} from "tweeter-shared";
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

  public async loadMoreFollowers(request: UserPageRequest): Promise<[User[], boolean]> {
    const response = await this.communicator.doPost<UserPageRequest, UserPageResponse>(request, "/follow/followers");
    return [response.users.map(Dto.toUser), response.hasMore];
  }

  public async loadMoreFollowees(request: UserPageRequest): Promise<[User[], boolean]> {
    const response = await this.communicator.doPost<UserPageRequest, UserPageResponse>(request, "/follow/followees");
    return [response.users.map(Dto.toUser), response.hasMore];
  }

  public async getIsFollowerStatus(request: IsFollowerRequest): Promise<boolean> {
    const response = await this.communicator.doPost<IsFollowerRequest, IsFollowerResponse>(request, "/follow/is-follower");
    return response.isFollower;
  }

  public async getFollowerCount(request: FollowUserRequest): Promise<number> {
    const response = await this.communicator.doPost<FollowUserRequest, FollowCountResponse>(request, "/follow/follower-count");
    return response.count;
  }

  public async getFolloweeCount(request: FollowUserRequest): Promise<number> {
    const response = await this.communicator.doPost<FollowUserRequest, FollowCountResponse>(request, "/follow/followee-count");
    return response.count;
  }

  public async follow(request: FollowUserRequest): Promise<[followerCount: number, followeeCount: number]> {
    const response = await this.communicator.doPost<FollowUserRequest, FollowResponse>(request, "/follow/follow");
    return [response.followerCount, response.followeeCount];
  }

  public async unfollow(request: FollowUserRequest): Promise<[followerCount: number, followeeCount: number]> {
    const response = await this.communicator.doPost<FollowUserRequest, FollowResponse>(request, "/follow/unfollow");
    return [response.followerCount, response.followeeCount];
  }

  public async loadMoreFeedItems(request: StatusPageRequest): Promise<[Status[], boolean]> {
    const response = await this.communicator.doPost<StatusPageRequest, StatusPageResponse>(request, "/status/feed");
    return [response.statuses.map(Dto.toStatus), response.hasMore];
  }

  public async loadMoreStoryItems(request: StatusPageRequest): Promise<[Status[], boolean]> {
    const response = await this.communicator.doPost<StatusPageRequest, StatusPageResponse>(request, "/status/story");
    return [response.statuses.map(Dto.toStatus), response.hasMore];
  }

  public async postStatus(request: PostStatusRequest): Promise<void> {
    await this.communicator.doPost<PostStatusRequest, TweeterResponse>(request, "/status/post");
  }
}
