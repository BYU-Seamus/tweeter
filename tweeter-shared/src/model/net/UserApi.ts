// AI-assisted: see AI-ATTRIBUTION.md
import { AuthTokenDto, UserDto } from "./Dtos";

export interface TweeterRequest {}
export interface TweeterResponse { success: boolean; message?: string; }
export interface LoginRequest extends TweeterRequest { alias: string; password: string; }
export interface RegisterRequest extends LoginRequest {
  firstName: string;
  lastName: string;
  imageStringBase64: string;
  imageFileExtension: string;
}
export interface AuthenticatedRequest extends TweeterRequest { authToken: AuthTokenDto; }
export interface GetUserRequest extends AuthenticatedRequest { alias: string; }
export interface AuthResponse extends TweeterResponse { user: UserDto; authToken: AuthTokenDto; }
export interface GetUserResponse extends TweeterResponse { user: UserDto | null; }
