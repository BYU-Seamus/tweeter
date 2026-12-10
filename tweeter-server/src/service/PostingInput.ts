// AI-assisted: see AI-ATTRIBUTION.md
import { Status } from "tweeter-shared";
import { REQUEST_ID_PATTERN } from "../dao/StatusIdentity";
import { ForbiddenError, ServiceError } from "./ServiceError";
export const MAX_POST_BYTES = 10_000;
export function validatePostingInput(actor: string, status: Status, requestId: string): void {
  if (status.user.alias !== actor) throw new ForbiddenError();
  if (!REQUEST_ID_PATTERN.test(requestId) || !status.post.trim() || Buffer.byteLength(status.post, "utf8") > MAX_POST_BYTES) {
    throw new ServiceError(400, "A valid posting request ID and a nonblank post up to 10000 UTF-8 bytes are required.");
  }
}
