// AI-assisted: see AI-ATTRIBUTION.md
import { APIGatewayProxyHandler } from "aws-lambda";
import { Dto, Status, StatusPageResponse, TweeterResponse } from "tweeter-shared";
import { StatusService } from "../service/StatusService";
import { apiHandler, BadRequest, Body, text, token, user } from "./ApiHandler";

type Operation = "feed" | "story" | "post";

function status(body: Body, field: string): Status {
  const value = body[field];
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new BadRequest(`${field} must be a status object`);
  const dto = value as Body;
  if (typeof dto.timestamp !== "number" || !Number.isFinite(dto.timestamp)) throw new BadRequest(`Invalid ${field} timestamp`);
  return new Status(text(dto, "post"), user(dto, "user"), dto.timestamp);
}

export function statusHandler(operation: Operation, service = new StatusService()): APIGatewayProxyHandler {
  return apiHandler(async (body): Promise<StatusPageResponse | TweeterResponse> => {
    const authToken = token(body);
    if (operation === "post") {
      await service.postStatus(authToken, status(body, "newStatus"));
      return { success: true };
    }
    const alias = text(body, "userAlias");
    const pageSize = body.pageSize;
    if (typeof pageSize !== "number" || !Number.isSafeInteger(pageSize) || pageSize <= 0) {
      throw new BadRequest("pageSize must be a positive integer");
    }
    const lastItem = body.lastItem === null ? null : status(body, "lastItem");
    const [statuses, hasMore] = operation === "feed"
      ? await service.loadMoreFeedItems(authToken, alias, pageSize, lastItem)
      : await service.loadMoreStoryItems(authToken, alias, pageSize, lastItem);
    return { success: true, statuses: statuses.map(Dto.status), hasMore };
  });
}
