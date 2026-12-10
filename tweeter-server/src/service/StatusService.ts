// AI-assisted: see AI-ATTRIBUTION.md
import { randomUUID } from "node:crypto";
import { AuthToken, Dto, Status } from "tweeter-shared";
import { DAOFactory } from "../dao/DAOFactory";
import { StoredStatus } from "../dao/Records";
import { ConflictError, StorageError } from "../dao/Errors";
import { STATUS_ID_PATTERN } from "../dao/StatusIdentity";
import { AuthorizationService, Clock } from "./AuthorizationService";
import { ForbiddenError, ServiceError } from "./ServiceError";
import { PostingDeliveryService } from "./PostingDeliveryService";
import { PostWorkReference } from "../queue/PostWorkReference";

import { PostingOperation } from "./AsyncPostService";
import { validatePostingInput } from "./PostingInput";
export { MAX_POST_BYTES } from "./PostingInput";
export const MAX_SYNCHRONOUS_FOLLOWERS = 1000;

export class StatusService {
  constructor(private readonly factory: DAOFactory, private readonly authorization: AuthorizationService,
    private readonly clock: Clock = Date.now, private readonly uniqueId: () => string = randomUUID,
    private readonly budgetMs = 20_000, private readonly posting?: PostingOperation) {}

  public async loadMoreFeedItems(authToken: AuthToken, userAlias: string, pageSize: number,
    lastItem: Status | null): Promise<[Status[], boolean]> {
    const actor = await this.authorization.authorize(authToken);
    if (userAlias !== actor) throw new ForbiddenError();
    return this.page(userAlias, pageSize, lastItem, "feeds");
  }
  public async loadMoreStoryItems(authToken: AuthToken, userAlias: string, pageSize: number,
    lastItem: Status | null): Promise<[Status[], boolean]> {
    await this.authorization.authorize(authToken);
    return this.page(userAlias, pageSize, lastItem, "stories");
  }
  private async page(alias: string, limit: number, lastItem: Status | null, kind: "stories" | "feeds"): Promise<[Status[], boolean]> {
    if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100) throw new ServiceError(400, "pageSize must be between 1 and 100");
    if (lastItem && (!lastItem.id || !STATUS_ID_PATTERN.test(lastItem.id))) throw new ServiceError(400, "Reload the timeline to continue with a valid status ID.");
    const page = await this.factory[kind]().page(alias, { limit, afterId: lastItem?.id ?? null });
    if (!page.items.length && page.cursor !== null) throw new StorageError("Timeline page has no continuation item");
    return [page.items.map(status => new Status(status.post, Dto.toUser(status.author), status.timestamp, status.id)), page.cursor !== null];
  }

  public async postStatus(authToken: AuthToken, newStatus: Status, requestId: string): Promise<void> {
    if (this.posting) return this.posting.postStatus(authToken, newStatus, requestId);
    const started = this.clock();
    const actor = await this.authorization.authorize(authToken);
    validatePostingInput(actor, newStatus, requestId);
    const stories = this.factory.stories();
    let posting = await stories.getPost(actor, requestId);
    if ((posting as { deliveryMode?: string } | null)?.deliveryMode === "history") throw new ServiceError(503, "This accepted post requires asynchronous posting to be enabled.");
    if (!posting) {
      const author = await this.factory.users().get(actor);
      if (!author) throw new ServiceError(404, "User not found.");
      const expectedCount = author.followerCount;
      if (expectedCount > MAX_SYNCHRONOUS_FOLLOWERS) throw new ServiceError(503, "Posting is temporarily unavailable for this audience.");
      const recipients = new Set<string>();
      let cursor: string | null = null;
      let examined = 0;
      let pages = 0;
      do {
        this.checkBudget(started);
        const page = await this.factory.follows().followers(actor, { limit: 100, cursor });
        examined += page.items.length;
        if (++pages > 40 || examined > MAX_SYNCHRONOUS_FOLLOWERS * 2 || (page.cursor !== null && page.cursor === cursor)) {
          throw new ServiceError(503, "Followers are updating. Retry this post.");
        }
        // A GSI may contain removed edges or omit fresh follows. Validate candidates
        // against strong base-table reads; count + transactional version checks
        // prove completeness and prevent an ABA follow/unfollow race.
        const present = await Promise.all(page.items.map(edge => this.factory.follows().get(edge.followerAlias, actor)));
        for (const edge of present) if (edge) recipients.add(edge.followerAlias);
        cursor = page.cursor;
      } while (cursor !== null);
      if (recipients.size !== expectedCount) throw new ServiceError(503, "Followers are updating. Retry this post.");
      const timestamp = this.clock();
      const status: StoredStatus = { id: `${String(timestamp).padStart(16, "0")}#${this.uniqueId()}`,
        post: newStatus.post, timestamp, author: author.profile };
      posting = { requestId, status, recipients: [...recipients].sort(), delivered: 0 };
      if (Buffer.byteLength(JSON.stringify(posting), "utf8") > 300_000) throw new ServiceError(400, "The post and audience are too large.");
      try { await stories.beginPost(posting, author.relationshipVersion ?? 0, expectedCount); }
      catch (error) {
        if (!(error instanceof ConflictError)) throw error;
        posting = await stories.getPost(actor, requestId);
        if (!posting) throw new ServiceError(409, "Followers changed while posting. Retry the same post.");
      }
    }
    if (posting.status.post !== newStatus.post) throw new ServiceError(409, "This posting request ID belongs to different content.");
    try {
      await new PostingDeliveryService(stories, this.factory.feeds()).deliver(
        PostWorkReference.from({ authorAlias: actor, requestId }), () => this.checkBudget(started));
    } catch (error) {
      if (error instanceof StorageError || error instanceof ConflictError) throw new ServiceError(503, "Post delivery is pending. Retry the same post to finish.");
      throw error;
    }
  }
  private checkBudget(started: number) {
    if (this.clock() - started >= this.budgetMs) throw new ServiceError(503, "Post delivery is pending. Retry the same post to finish.");
  }
}
