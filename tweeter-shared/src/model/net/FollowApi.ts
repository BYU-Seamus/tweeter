// AI-assisted: see AI-ATTRIBUTION.md
import { UserDto } from "./Dtos";
import { AuthenticatedRequest, TweeterResponse } from "./UserApi";

export interface UserPageRequest extends AuthenticatedRequest {
  userAlias: string;
  pageSize: number; // integer, 1..100
  /** Only the alias determines continuation; null starts this owner's list. */
  lastUser: UserDto | null;
}
export interface FollowUserRequest extends AuthenticatedRequest { user: UserDto; }
export interface IsFollowerRequest extends FollowUserRequest { selectedUser: UserDto; }
export interface UserPageResponse extends TweeterResponse { users: UserDto[]; hasMore: boolean; }
export interface IsFollowerResponse extends TweeterResponse { isFollower: boolean; }
export interface FollowCountResponse extends TweeterResponse { count: number; }
export interface FollowResponse extends TweeterResponse { followerCount: number; followeeCount: number; }
