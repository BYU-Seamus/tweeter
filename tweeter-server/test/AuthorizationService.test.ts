// AI-assisted: see AI-ATTRIBUTION.md
import { createHash } from "node:crypto";
import { AuthToken } from "tweeter-shared";
import { anything, capture, deepEqual, instance, mock, verify, when } from "@typestrong/ts-mockito";
import { DAOFactory } from "../src/dao/DAOFactory";
import { SessionDAO } from "../src/dao/SessionDAO";
import { SessionRecord } from "../src/dao/Records";
import { AuthorizationService, DEFAULT_SESSION_TIMEOUT_MS } from "../src/service/AuthorizationService";

const digest = (token: string) => createHash("sha256").update(token).digest("hex");
describe("AuthorizationService", () => {
  let sessions: SessionDAO, service: AuthorizationService, now: number;
  const token = new AuthToken("server-token", 99999999999999);
  const record: SessionRecord = { tokenDigest: digest(token.token), alias: "@alice", lastActivity: 900, expiresAt: 2000 };
  beforeEach(() => {
    now = 1000;
    const factory = mock<DAOFactory>(); sessions = mock<SessionDAO>();
    when(factory.sessions()).thenReturn(instance(sessions));
    when(sessions.get(record.tokenDigest)).thenResolve({ ...record });
    when(sessions.refresh(anything(), anything(), anything())).thenResolve(true);
    service = new AuthorizationService(instance(factory), () => now, 5000);
  });

  it("issues distinct unpredictable bearer tokens and stores digests with server timestamps", async () => {
    const first = await service.issue("@alice");
    const second = await service.issue("@alice");
    expect(first.token).toMatch(/^[\w-]{43}$/);
    expect(first.token).not.toBe(second.token);
    expect(first.timestamp).toBe(now);
    expect(capture(sessions.create).first()[0]).toEqual({ tokenDigest: digest(first.token), alias: "@alice", lastActivity: now, expiresAt: 6000 });
    expect(JSON.stringify(capture(sessions.create).first()[0])).not.toContain(first.token);
  });

  it("uses a 30-minute default inactivity timeout", async () => {
    const factory = mock<DAOFactory>(); when(factory.sessions()).thenReturn(instance(sessions));
    await new AuthorizationService(instance(factory), () => now).issue("@alice");
    expect(capture(sessions.create).last()[0].expiresAt).toBe(now + DEFAULT_SESSION_TIMEOUT_MS);
  });

  it("derives the actor from storage and refreshes without trusting the client timestamp", async () => {
    expect(await service.authorize(token)).toBe("@alice");
    verify(sessions.refresh(record.tokenDigest, now, 6000)).once();
  });

  it.each([2000, 2001])("rejects sessions at or after expiry (%s) without relying on TTL deletion", async time => {
    now = time;
    await expect(service.authorize(token)).rejects.toMatchObject({ statusCode: 401 });
    verify(sessions.refresh(anything(), anything(), anything())).never();
  });

  it("accepts the last millisecond before expiry", async () => {
    now = 1999;
    expect(await service.authorize(token)).toBe("@alice");
    verify(sessions.refresh(record.tokenDigest, 1999, 6999)).once();
  });

  it("rejects a missing session", async () => {
    when(sessions.get(record.tokenDigest)).thenResolve(null);
    await expect(service.authorize(token)).rejects.toMatchObject({ statusCode: 401 });
    verify(sessions.refresh(anything(), anything(), anything())).never();
  });

  it("rejects blank bearer tokens without accessing storage", async () => {
    await expect(service.authorize(new AuthToken(" ", 0))).rejects.toMatchObject({ statusCode: 401 });
    verify(sessions.get(anything())).never();
  });

  it("fails when a logout/expiry race rejects the conditional refresh, never recreating the session", async () => {
    when(sessions.refresh(anything(), anything(), anything())).thenResolve(false);
    await expect(service.authorize(token)).rejects.toMatchObject({ statusCode: 401 });
    verify(sessions.create(anything())).never();
  });

  it("rechecks time after reading rather than refreshing a session that expired during the read", async () => {
    when(sessions.get(anything())).thenCall(async () => { now = record.expiresAt; return record; });
    await expect(service.authorize(token)).rejects.toMatchObject({ statusCode: 401 });
    verify(sessions.refresh(anything(), anything(), anything())).never();
  });

  it("deletes a valid session without refreshing it", async () => {
    await service.logout(token);
    verify(sessions.delete(record.tokenDigest)).once();
    verify(sessions.refresh(anything(), anything(), anything())).never();
  });

  it("rejects logout of an expired session", async () => {
    now = record.expiresAt;
    await expect(service.logout(token)).rejects.toMatchObject({ statusCode: 401 });
    verify(sessions.delete(anything())).never();
  });

  it("slides expiry during activity and revokes subsequent requests after logout", async () => {
    // Stateful isolated collaborator enforces the SessionDAO contract, not AWS semantics.
    let stored: SessionRecord | null = { ...record };
    when(sessions.get(record.tokenDigest)).thenCall(async () => stored && { ...stored });
    when(sessions.refresh(anything(), anything(), anything())).thenCall(async (_digest, activity, expiry) => {
      if (!stored || stored.expiresAt <= activity) return false;
      stored = { ...stored, lastActivity: activity, expiresAt: expiry }; return true;
    });
    when(sessions.delete(record.tokenDigest)).thenCall(async () => { stored = null; });
    await service.authorize(token);
    now = 5999;
    await service.authorize(new AuthToken(token.token, -1));
    expect(stored).toEqual({ ...record, lastActivity: 5999, expiresAt: 10999 });
    await service.logout(token);
    await expect(service.authorize(token)).rejects.toMatchObject({ statusCode: 401 });
    verify(sessions.create(anything())).never();
  });

  it.each([0, -1, NaN, Infinity, 1.5])("rejects invalid timeout configuration: %s", timeout => {
    expect(() => new AuthorizationService(instance(mock<DAOFactory>()), () => now, timeout)).toThrow("Invalid session inactivity timeout");
  });
});
