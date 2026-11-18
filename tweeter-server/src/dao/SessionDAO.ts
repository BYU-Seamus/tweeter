// AI-assisted: see AI-ATTRIBUTION.md
import { SessionRecord } from "./Records";
export interface SessionDAO {
  create(session: SessionRecord): Promise<void>;
  get(tokenDigest: string): Promise<SessionRecord | null>;
  /** Atomically refresh only an existing, unexpired session; never shorten expiry. */
  refresh(tokenDigest: string, now: number, expiresAt: number): Promise<boolean>;
  delete(tokenDigest: string): Promise<void>;
}
