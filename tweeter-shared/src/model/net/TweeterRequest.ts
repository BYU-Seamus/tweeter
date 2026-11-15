// AI-assisted: see AI-ATTRIBUTION.md on the docs branch.
import { AuthTokenDto, StatusDto, UserDto } from "../dto/DomainDto";

export interface TweeterRequest {}
export interface AuthenticatedRequest extends TweeterRequest { authToken: AuthTokenDto; }
export interface LoginRequest extends TweeterRequest { alias: string; password: string; }
export interface RegisterRequest extends LoginRequest {
  firstName: string;
  lastName: string;
  imageStringBase64: string;
  imageFileExtension: string;
}
export interface UserRequest extends AuthenticatedRequest { userAlias: string; }
export interface IsFollowerRequest extends UserRequest { followerAlias: string; }
export interface PagedRequest<T> extends UserRequest { pageSize: number; lastItem: T | null; }
export type PagedUserRequest = PagedRequest<UserDto>;
export type PagedStatusRequest = PagedRequest<StatusDto>;
export interface PostStatusRequest extends AuthenticatedRequest { status: StatusDto; }
