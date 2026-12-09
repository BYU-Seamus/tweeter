// AI-assisted: see AI-ATTRIBUTION.md
import { REQUEST_ID_PATTERN } from "../dao/StatusIdentity";

export class InvalidPostWorkReferenceError extends Error {
  constructor() { super("A posting work reference requires only an authorAlias and requestId."); }
}

/** Work carries identity only; canonical content and audience remain in the journal. */
export class PostWorkReference {
  private constructor(public readonly authorAlias: string, public readonly requestId: string) {
    Object.freeze(this);
  }

  static from(value: unknown): PostWorkReference {
    if (!value || typeof value !== "object" || Array.isArray(value)) throw new InvalidPostWorkReferenceError();
    const fields = value as Record<string, unknown>;
    const { authorAlias, requestId } = fields;
    // Match existing account bounds, including older aliases accepted before route-safe registration.
    if (Object.keys(fields).length !== 2 || typeof authorAlias !== "string" || !authorAlias.trim() ||
      Buffer.byteLength(authorAlias, "utf8") > 100 || typeof requestId !== "string" || !REQUEST_ID_PATTERN.test(requestId)) {
      throw new InvalidPostWorkReferenceError();
    }
    return new PostWorkReference(authorAlias, requestId);
  }
}
