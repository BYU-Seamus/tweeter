// AI-assisted: see AI-ATTRIBUTION.md
import { AsyncPostingDAO } from "../dao/AsyncPostingDAO";
import { AsyncPostService } from "../service/AsyncPostService";
import { PostingDeliveryService } from "../service/PostingDeliveryService";
import { DAOFactory } from "../dao/DAOFactory";
import { AwsDAOFactory, storageConfig } from "../dao/aws/AwsDAOFactory";
import { AuthorizationService, Clock, DEFAULT_SESSION_TIMEOUT_MS } from "../service/AuthorizationService";
import { FollowService } from "../service/FollowService";
import { StatusService } from "../service/StatusService";
import { UserService } from "../service/UserService";

/** Only this Lambda composition root chooses the concrete storage provider. */
export function createServices(factory: DAOFactory, clock: Clock = Date.now, timeoutMs = DEFAULT_SESSION_TIMEOUT_MS, posts?: AsyncPostingDAO) {
  const authorization = new AuthorizationService(factory, clock, timeoutMs);
  return { user: new UserService(factory, authorization),
    follow: new FollowService(factory, authorization, clock), status: new StatusService(factory, authorization, clock, undefined, undefined, posts
      ? new AsyncPostService(factory, authorization, posts, new PostingDeliveryService(factory.stories(), factory.feeds()), clock) : undefined) };
}

let services: ReturnType<typeof createServices> | undefined;
export function getServices() {
  if (!services) {
    const minutes = process.env.SESSION_INACTIVITY_MINUTES;
    const timeoutMs = minutes === undefined ? DEFAULT_SESSION_TIMEOUT_MS : Number(minutes) * 60_000;
    const factory = new AwsDAOFactory(storageConfig());
    services = createServices(factory, Date.now, timeoutMs, process.env.ASYNC_POSTING_ENABLED === "true" ? factory.asyncPosts() : undefined);
  }
  return services;
}
