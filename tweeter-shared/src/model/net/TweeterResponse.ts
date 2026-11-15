// AI-assisted: see AI-ATTRIBUTION.md on the docs branch.
import { AuthTokenDto, UserDto } from "../dto/DomainDto";

export interface TweeterResponse { success: boolean; message?: string; }
export interface AuthResponse extends TweeterResponse { user: UserDto; authToken: AuthTokenDto; }
export interface UserResponse extends TweeterResponse { user: UserDto | null; }
export interface PagedResponse<T> extends TweeterResponse { items: T[]; hasMore: boolean; }
export interface CountResponse extends TweeterResponse { count: number; }
export interface IsFollowerResponse extends TweeterResponse { isFollower: boolean; }
export interface FollowResponse extends TweeterResponse { followerCount: number; followeeCount: number; }
