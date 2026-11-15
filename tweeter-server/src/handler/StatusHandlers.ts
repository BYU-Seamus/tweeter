// AI-assisted: see AI-ATTRIBUTION.md
import { AuthToken, PagedResponse, PagedStatusRequest, PostStatusRequest, Status, StatusDto, TweeterResponse } from "tweeter-shared";
import { StatusService } from "../service/StatusService";
import { handler, page, status, token } from "./Validation";

const service = new StatusService();
const statusPage = (r: Record<string, unknown>) => { token(r.authToken); page(r, "status"); };

export const feed = handler<PagedStatusRequest, PagedResponse<StatusDto>>(statusPage, async r => {
  const [items, hasMore] = await service.loadMoreFeedItems(AuthToken.fromDto(r.authToken), r.userAlias,
    r.pageSize, r.lastItem === null ? null : Status.fromDto(r.lastItem));
  return { success: true, items: items.map(s => s.dto), hasMore };
});

export const story = handler<PagedStatusRequest, PagedResponse<StatusDto>>(statusPage, async r => {
  const [items, hasMore] = await service.loadMoreStoryItems(AuthToken.fromDto(r.authToken), r.userAlias,
    r.pageSize, r.lastItem === null ? null : Status.fromDto(r.lastItem));
  return { success: true, items: items.map(s => s.dto), hasMore };
});

export const postStatus = handler<PostStatusRequest, TweeterResponse>(r => {
  token(r.authToken); status(r.status);
}, async r => {
  await service.postStatus(AuthToken.fromDto(r.authToken), Status.fromDto(r.status));
  return { success: true };
});
