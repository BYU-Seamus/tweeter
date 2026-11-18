// AI-assisted: see AI-ATTRIBUTION.md
import { InvalidStorageInputError } from "../Errors";
import { PageRequest } from "../Records";

export function pageLimit(page: PageRequest): number {
  if (!Number.isSafeInteger(page.limit) || page.limit < 1 || page.limit > 100) {
    throw new InvalidStorageInputError("Page size must be between 1 and 100");
  }
  return page.limit;
}
/** Scope-bound opaque cursors. All key names, values and partition ownership are checked. */
export function decodeCursor(cursor: string | null | undefined, scope: string,
  keys: readonly string[], partition: Record<string, string>): Record<string, string> | undefined {
  if (cursor == null) return undefined;
  try {
    if (cursor.length > 4096 || !/^[A-Za-z0-9_-]+$/.test(cursor)) throw new Error();
    const decoded = JSON.parse(Buffer.from(cursor, "base64url").toString("utf8"));
    const key = decoded.key;
    if (decoded.scope !== scope || !key || typeof key !== "object" || Array.isArray(key) ||
      Object.keys(key).length !== keys.length ||
      !keys.every(name => typeof key[name] === "string" && key[name].length > 0) ||
      !Object.entries(partition).every(([name, value]) => key[name] === value)) throw new Error();
    return key;
  } catch { throw new InvalidStorageInputError("Invalid page cursor"); }
}
export function encodeCursor(scope: string, key?: Record<string, unknown>): string | null {
  return key ? Buffer.from(JSON.stringify({ scope, key })).toString("base64url") : null;
}
