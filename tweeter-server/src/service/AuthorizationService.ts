// AI-assisted: see AI-ATTRIBUTION.md
import { createHash, randomBytes } from "node:crypto";
import { AuthToken } from "tweeter-shared";
import { DAOFactory } from "../dao/DAOFactory";
import { UnauthorizedError } from "./ServiceError";

export type Clock = () => number;
export const DEFAULT_SESSION_TIMEOUT_MS = 30 * 60 * 1000;

export class AuthorizationService {
  constructor(private readonly factory: DAOFactory, private readonly clock: Clock = Date.now,
    private readonly timeoutMs = DEFAULT_SESSION_TIMEOUT_MS) {
    if (!Number.isSafeInteger(timeoutMs) || timeoutMs <= 0) throw new Error("Invalid session inactivity timeout");
  }

  private digest(token: string): string {
    return createHash("sha256").update(token).digest("hex");
  }

  async issue(alias: string): Promise<AuthToken> {
    const token = randomBytes(32).toString("base64url");
    const now = this.clock();
    await this.factory.sessions().create({ tokenDigest: this.digest(token), alias,
      lastActivity: now, expiresAt: now + this.timeoutMs });
    return new AuthToken(token, now);
  }

  /** Client timestamps never participate in expiry or identity decisions. */
  async authorize(authToken: AuthToken): Promise<string> {
    const session = await this.activeSession(authToken);
    const now = this.clock();
    if (session.expiresAt <= now ||
      !await this.factory.sessions().refresh(session.tokenDigest, now, now + this.timeoutMs)) {
      throw new UnauthorizedError();
    }
    return session.alias;
  }

  async logout(authToken: AuthToken): Promise<void> {
    const session = await this.activeSession(authToken);
    // Do not refresh on logout. A concurrent late refresh cannot recreate this row.
    await this.factory.sessions().delete(session.tokenDigest);
  }

  private async activeSession(authToken: AuthToken) {
    if (!authToken?.token?.trim()) throw new UnauthorizedError();
    const session = await this.factory.sessions().get(this.digest(authToken.token));
    if (!session || session.expiresAt <= this.clock()) throw new UnauthorizedError();
    return session;
  }
}
