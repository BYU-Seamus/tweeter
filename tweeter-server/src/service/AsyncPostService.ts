// AI-assisted: see AI-ATTRIBUTION.md
import { randomUUID } from "node:crypto";
import { AuthToken, Status } from "tweeter-shared";
import { DAOFactory } from "../dao/DAOFactory";
import { AsyncPostingDAO, HistoryPosting } from "../dao/AsyncPostingDAO";
import { ConflictError, StorageError } from "../dao/Errors";
import { PostWorkReference } from "../queue/PostWorkReference";
import { AuthorizationService, Clock } from "./AuthorizationService";
import { PostingDeliveryService } from "./PostingDeliveryService";
import { validatePostingInput } from "./PostingInput";
import { ServiceError } from "./ServiceError";

export interface PostingOperation { postStatus(token: AuthToken, status: Status, requestId: string): Promise<void>; }
export class AsyncPostService implements PostingOperation {
  constructor(private readonly factory: DAOFactory, private readonly authorization: AuthorizationService,
    private readonly posts: AsyncPostingDAO, private readonly legacy: PostingDeliveryService,
    private readonly clock: Clock = Date.now, private readonly uniqueId: () => string = randomUUID) {}
  async postStatus(token: AuthToken, incoming: Status, requestId: string): Promise<void> {
    const started = this.clock(), actor = await this.authorization.authorize(token);
    validatePostingInput(actor, incoming, requestId);
    const reference = PostWorkReference.from({ authorAlias: actor, requestId });
    let saved = await this.posts.get(reference);
    if (!saved) {
      const author = await this.factory.users().get(actor);
      if (!author) throw new ServiceError(404, "User not found.");
      if (author.followerCount > 10000) throw new ServiceError(503, "Posting supports audiences up to 10000 followers.");
      if (author.followerCount && !author.audienceHistoryReady) throw new ServiceError(503, "This account's existing followers need migration before asynchronous posting.");
      const timestamp = this.clock();
      const posting: HistoryPosting = { deliveryMode: "history", requestId, audienceVersion: author.relationshipVersion ?? 0,
        recipientCount: author.followerCount, status: { id: `${String(timestamp).padStart(16, "0")}#${this.uniqueId()}`,
          timestamp, post: incoming.post, author: author.profile } };
      if (Buffer.byteLength(JSON.stringify(posting), "utf8") > 300000) throw new ServiceError(400, "The post is too large.");
      try { await this.posts.accept(posting); saved = posting; }
      catch (error) {
        if (!(error instanceof ConflictError)) throw error;
        saved = await this.posts.get(reference);
        if (!saved) throw new ServiceError(409, "Followers changed while posting. Retry the same post.");
      }
    }
    if (saved.requestId !== requestId || saved.status.author.alias !== actor) throw new StorageError("Posting identity is inconsistent");
    if (saved.status.post !== incoming.post) throw new ServiceError(409, "This posting request ID belongs to different content.");
    if (saved.deliveryMode !== "history") {
      try { await this.legacy.deliver(reference, () => {
        if (this.clock() - started >= 20000) throw new ServiceError(503, "Post delivery is pending. Retry the same post to finish.");
      }); } catch (error) {
        if (error instanceof StorageError || error instanceof ConflictError) throw new ServiceError(503, "Post delivery is pending. Retry the same post to finish.");
        throw error;
      }
    }
    // Success means a durable story + versioned audience + outbox, independent of browser/session lifetime.
  }
}
