// AI-assisted: see AI-ATTRIBUTION.md
import { StatusDto } from "./Dtos";
import { AuthenticatedRequest, TweeterResponse } from "./UserApi";

export interface StatusPageRequest extends AuthenticatedRequest {
  userAlias: string;
  pageSize: number;
  lastItem: StatusDto | null;
}
export interface StatusPageResponse extends TweeterResponse { statuses: StatusDto[]; hasMore: boolean; }
export interface PostStatusRequest extends AuthenticatedRequest { newStatus: StatusDto; }
