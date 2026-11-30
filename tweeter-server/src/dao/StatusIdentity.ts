// AI-assisted: see AI-ATTRIBUTION.md
import { InvalidStorageInputError } from "./Errors";
import { StoredStatus } from "./Records";

export const STATUS_ID_PATTERN = /^\d{16}#[A-Za-z0-9_-]{1,100}$/;
export const REQUEST_ID_PATTERN = /^[A-Za-z0-9_-]{16,100}$/;
export function statusKey(status: StoredStatus): string {
  if (!Number.isSafeInteger(status.timestamp) || status.timestamp < 0 ||
    !STATUS_ID_PATTERN.test(status.id) || status.id.slice(0, 16) !== String(status.timestamp).padStart(16, "0")) {
    throw new InvalidStorageInputError("Status ID must contain its immutable timestamp and unique suffix");
  }
  return status.id;
}
