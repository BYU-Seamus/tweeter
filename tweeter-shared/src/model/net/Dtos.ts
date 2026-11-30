// AI-assisted: see AI-ATTRIBUTION.md
import { User } from "../domain/User";
import { AuthToken } from "../domain/AuthToken";
import { Status } from "../domain/Status";

export interface UserDto { firstName: string; lastName: string; alias: string; imageUrl: string; }
export interface AuthTokenDto { token: string; timestamp: number; }
export interface StatusDto { post: string; user: UserDto; timestamp: number; id?: string; }

export class Dto {
  public static user(user: User): UserDto {
    return { firstName: user.firstName, lastName: user.lastName, alias: user.alias, imageUrl: user.imageUrl };
  }
  public static toUser(dto: UserDto): User {
    return new User(dto.firstName, dto.lastName, dto.alias, dto.imageUrl);
  }
  public static token(token: AuthToken): AuthTokenDto {
    return { token: token.token, timestamp: token.timestamp };
  }
  public static toToken(dto: AuthTokenDto): AuthToken {
    return new AuthToken(dto.token, dto.timestamp);
  }
  public static status(status: Status): StatusDto {
    return { post: status.post, user: Dto.user(status.user), timestamp: status.timestamp, ...(status.id ? { id: status.id } : {}) };
  }
  public static toStatus(dto: StatusDto): Status {
    return new Status(dto.post, Dto.toUser(dto.user), dto.timestamp, dto.id);
  }
}
