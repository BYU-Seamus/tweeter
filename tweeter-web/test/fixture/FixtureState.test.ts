// AI-assisted: see AI-ATTRIBUTION.md
import { chmod, mkdtemp, readFile, rm, stat, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { FixtureStateFile, fixtureAlias, validateIdentity } from "../../scripts/load-fixture/FixtureState";

const identity = { apiUrl: "https://example.test/dev", scope: "fixture-test", followers: 10_000 };
let directory: string, path: string;
beforeEach(async () => { directory = await mkdtemp(join(tmpdir(), "tweeter-fixture-state-test-")); path = join(directory, "state.json"); });
afterEach(async () => { await rm(directory, { recursive: true, force: true }); });

it("persists private credentials before use and resumes an atomic checkpoint with the same password", async () => {
  const file = new FixtureStateFile(path, identity);
  const first = await file.loadOrCreate();
  expect(first.nextMember).toBe(0);
  expect(first.password).toMatch(/^[A-Za-z0-9_-]{32}$/);
  expect((await stat(path)).mode & 0o777).toBe(0o600);
  await file.save({ ...first, nextMember: 25 });
  const resumed = await new FixtureStateFile(path, identity).loadOrCreate();
  expect(resumed).toEqual({ ...first, nextMember: 25 });
  expect(fixtureAlias(resumed, 9999)).toBe("@load-fixture-test-member-09999");
  expect(fixtureAlias(resumed, "author")).toBe("@load-fixture-test-author");
  expect(await readFile(path, "utf8")).not.toMatch(/authToken|tokenDigest/);
});
it.each([
  { ...identity, apiUrl: "https://other.test" },
  { ...identity, scope: "other" },
  { ...identity, followers: 9999 },
])("refuses to reuse another API, scope or count", async other => {
  const original = await new FixtureStateFile(path, identity).loadOrCreate();
  await expect(new FixtureStateFile(path, other).loadOrCreate()).rejects.toThrow("different API/scope/count");
  expect(JSON.parse(await readFile(path, "utf8"))).toEqual(original);
});
it("refuses public credentials, symlinks and corrupt checkpoints", async () => {
  const file = new FixtureStateFile(path, identity);
  const original = await file.loadOrCreate();
  await chmod(path, 0o644);
  await expect(file.loadOrCreate()).rejects.toThrow("private mode-0600");
  await chmod(path, 0o600);
  const link = join(directory, "link.json");
  await symlink(path, link);
  await expect(new FixtureStateFile(link, identity).loadOrCreate()).rejects.toMatchObject({ code: "ELOOP" });
  await writeFile(path, JSON.stringify({ ...original, nextMember: -1 }));
  await expect(file.loadOrCreate()).rejects.toThrow("corrupt");
});
it.each([
  { ...identity, scope: "../escape" }, { ...identity, followers: 0 }, { ...identity, followers: 10_001 },
  { ...identity, apiUrl: "https://user:password@example.test" }, { ...identity, apiUrl: "http://example.test" },
])("rejects invalid fixture configuration before creating credentials", invalid => {
  expect(() => validateIdentity(invalid)).toThrow();
});
