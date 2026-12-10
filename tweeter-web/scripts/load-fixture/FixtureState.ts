// AI-assisted: see AI-ATTRIBUTION.md
import { randomBytes, randomUUID } from "node:crypto";
import { constants } from "node:fs";
import { open, rename, unlink } from "node:fs/promises";

export interface FixtureIdentity { apiUrl: string; scope: string; followers: number; }
export interface FixtureState extends FixtureIdentity {
  version: 1;
  password: string;
  nextMember: number;
  verifiedAt?: string;
}

export function validateIdentity(identity: FixtureIdentity): void {
  const url = new URL(identity.apiUrl);
  if (url.username || url.password || url.search || url.hash ||
    (url.protocol !== "https:" && !(url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname)))) {
    throw new Error("Fixture API must be HTTPS (or local HTTP), without credentials, query or fragment");
  }
  if (!/^[A-Za-z0-9-]{1,32}$/.test(identity.scope)) throw new Error("Fixture scope requires 1–32 letters, digits or hyphens");
  if (!Number.isInteger(identity.followers) || identity.followers < 1 || identity.followers > 10_000) {
    throw new Error("Fixture follower count must be between 1 and 10000");
  }
}

function validateState(value: unknown, identity: FixtureIdentity): asserts value is FixtureState {
  const state = value as FixtureState | null;
  if (!state || state.version !== 1 || state.apiUrl !== identity.apiUrl || state.scope !== identity.scope || state.followers !== identity.followers) {
    throw new Error("Fixture state belongs to a different API/scope/count or format; preserve it and choose a new scope");
  }
  if (typeof state.password !== "string" || !/^[A-Za-z0-9_-]{32}$/.test(state.password) ||
    !Number.isInteger(state.nextMember) || state.nextMember < 0 || state.nextMember > state.followers ||
    (state.verifiedAt !== undefined && (typeof state.verifiedAt !== "string" || !Number.isFinite(Date.parse(state.verifiedAt))))) {
    throw new Error("Fixture state is corrupt; do not replace its credentials or reset accounts");
  }
}

export const fixtureAlias = (state: FixtureIdentity, member: number | "author") =>
  `@load-${state.scope}-${member === "author" ? "author" : `member-${String(member).padStart(5, "0")}`}`;

/** Credentials exist before the first remote write; checkpoints replace the file atomically. */
export class FixtureStateFile {
  constructor(readonly path: string, private readonly identity: FixtureIdentity) { validateIdentity(identity); }

  async loadOrCreate(): Promise<FixtureState> {
    try {
      const file = await open(this.path, constants.O_RDONLY | constants.O_NOFOLLOW);
      try {
        const stat = await file.stat();
        if (!stat.isFile() || (stat.mode & 0o777) !== 0o600 || stat.uid !== process.getuid?.()) {
          throw new Error("Fixture state must be a private mode-0600 regular file owned by this user");
        }
        const value: unknown = JSON.parse(await file.readFile("utf8"));
        validateState(value, this.identity);
        return value;
      } finally { await file.close(); }
    } catch (error) { if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error; }
    const state: FixtureState = { ...this.identity, version: 1, password: randomBytes(24).toString("base64url"), nextMember: 0 };
    const file = await open(this.path, "wx", 0o600);
    try { await file.writeFile(JSON.stringify(state) + "\n"); await file.sync(); }
    finally { await file.close(); }
    return state;
  }

  async save(state: FixtureState): Promise<void> {
    validateState(state, this.identity);
    const temporary = `${this.path}.${randomUUID()}.tmp`;
    const file = await open(temporary, "wx", 0o600);
    try {
      await file.writeFile(JSON.stringify(state) + "\n");
      await file.sync();
    } finally { await file.close(); }
    try { await rename(temporary, this.path); }
    catch (error) { await unlink(temporary); throw error; }
  }
}
