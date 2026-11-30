// AI-assisted: see AI-ATTRIBUTION.md
import { APIGatewayProxyHandler } from "aws-lambda";
import { Dto, Status, StatusPageResponse, TweeterResponse } from "tweeter-shared";
import { STATUS_ID_PATTERN, REQUEST_ID_PATTERN } from "../dao/StatusIdentity";
import { MAX_POST_BYTES, StatusService } from "../service/StatusService";
import { apiHandler, BadRequest, Body, text, token, user } from "./ApiHandler";

type Operation = "feed" | "story" | "post";

function status(body: Body, field: string): Status {
  const value = body[field];
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new BadRequest(`${field} must be a status object`);
  const dto = value as Body;
  if (typeof dto.timestamp !== "number" || !Number.isFinite(dto.timestamp)) throw new BadRequest(`Invalid ${field} timestamp`);
  if (dto.id !== undefined && (typeof dto.id !== "string" || !STATUS_ID_PATTERN.test(dto.id))) throw new BadRequest("Invalid status ID");
  const post = text(dto, "post");
  if (Buffer.byteLength(post, "utf8") > MAX_POST_BYTES) throw new BadRequest("Post must be at most 10000 UTF-8 bytes");
  return new Status(post, user(dto, "user"), dto.timestamp, dto.id as string | undefined);
}

export function statusHandler(operation: Operation, service: StatusService): APIGatewayProxyHandler {
  return apiHandler(async (body): Promise<StatusPageResponse | TweeterResponse> => {
    const authToken = token(body);
    if (operation === "post") {
      const requestId = text(body, "requestId");
      if (!REQUEST_ID_PATTERN.test(requestId)) throw new BadRequest("Invalid posting request ID");
      await service.postStatus(authToken, status(body, "newStatus"), requestId);
      return { success: true };
    }
    const alias = text(body, "userAlias");
    const pageSize = body.pageSize;
    if (typeof pageSize !== "number" || !Number.isSafeInteger(pageSize) || pageSize <= 0 || pageSize > 100) {
      throw new BadRequest("pageSize must be between 1 and 100");
    }
    const lastItem = body.lastItem === null ? null : status(body, "lastItem");
    const [statuses, hasMore] = operation === "feed"
      ? await service.loadMoreFeedItems(authToken, alias, pageSize, lastItem)
      : await service.loadMoreStoryItems(authToken, alias, pageSize, lastItem);
    return { success: true, statuses: statuses.map(Dto.status), hasMore };
  });
}
