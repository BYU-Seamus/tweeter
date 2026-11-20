// AI-assisted: see AI-ATTRIBUTION.md
import { DAOFactory } from "../dao/DAOFactory";
import { AwsDAOFactory, storageConfig } from "../dao/aws/AwsDAOFactory";
import { AuthorizationService, Clock, DEFAULT_SESSION_TIMEOUT_MS } from "../service/AuthorizationService";
import { FollowService } from "../service/FollowService";
import { StatusService } from "../service/StatusService";
import { UserService } from "../service/UserService";

/** Only this Lambda composition root chooses the concrete storage provider. */
export function createServices(factory: DAOFactory, clock: Clock = Date.now, timeoutMs = DEFAULT_SESSION_TIMEOUT_MS) {
  const authorization = new AuthorizationService(factory, clock, timeoutMs);
  return { user: new UserService(factory, authorization),
    follow: new FollowService(factory, authorization, clock), status: new StatusService(factory, authorization, clock) };
}

let services: ReturnType<typeof createServices> | undefined;
export function getServices() {
  if (!services) {
    const minutes = process.env.SESSION_INACTIVITY_MINUTES;
    const timeoutMs = minutes === undefined ? DEFAULT_SESSION_TIMEOUT_MS : Number(minutes) * 60_000;
    services = createServices(new AwsDAOFactory(storageConfig()), Date.now, timeoutMs);
  }
  return services;
}
