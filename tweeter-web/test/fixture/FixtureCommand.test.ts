// AI-assisted: see AI-ATTRIBUTION.md
import { execFile } from "node:child_process";
import { createServer, Server } from "node:http";
import { mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { promisify } from "node:util";

const execute = promisify(execFile);
const root = resolve(__dirname, "../../..");
let directory: string, server: Server, apiUrl: string;
let requests = 0;
const users = new Map<string, { user: { alias: string; firstName: string; lastName: string; imageUrl: string }; password: string }>();
const followers = new Set<string>();

beforeAll(async () => {
  directory = await mkdtemp(join(tmpdir(), "tweeter-fixture-command-test-"));
  server = createServer(async (request, response) => {
    requests++;
    let text = "";
    for await (const chunk of request) text += chunk;
    const body = JSON.parse(text);
    let status = 200, result: Record<string, unknown> = { success: true };
    const account = users.get(body.alias);
    switch (request.url) {
      case "/user/login":
        if (!account || body.password !== account.password) { status = 401; result = { success: false }; break; }
        result = { success: true, user: account.user, authToken: { token: body.alias, timestamp: 0 } }; break;
      case "/user/register": {
        const user = { alias: body.alias, firstName: body.firstName, lastName: body.lastName, imageUrl: "photo" };
        users.set(body.alias, { user, password: body.password });
        result = { success: true, user, authToken: { token: body.alias, timestamp: 0 } }; break;
      }
      case "/user/logout": break;
      case "/follow/is-follower": result.isFollower = followers.has(body.authToken.token); break;
      case "/follow/follow": followers.add(body.authToken.token); result.followerCount = followers.size; result.followeeCount = 1; break;
      case "/follow/follower-count": result.count = followers.size; break;
      case "/follow/followee-count": result.count = followers.has(body.authToken.token) ? 1 : 0; break;
      case "/follow/followers": result.users = [...followers].sort().map(alias => users.get(alias)!.user); result.hasMore = false; break;
      default: status = 404; result = { success: false };
    }
    response.writeHead(status, { "Content-Type": "application/json" }); response.end(JSON.stringify(result));
  });
  await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve));
  apiUrl = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
});
afterAll(async () => {
  await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  await rm(directory, { recursive: true, force: true });
});
const command = (overrides: NodeJS.ProcessEnv = {}, args: string[] = []) => execute(process.execPath, [join(root, "scripts/setup-load-fixture.cjs"), ...args], {
  cwd: root, env: { ...process.env, TWEETER_API_URL: apiUrl, TWEETER_HISTORY_WRITERS_READY: "true", TWEETER_LOAD_SCOPE: "command-test",
    TWEETER_LOAD_FOLLOWERS: "2", TWEETER_LOAD_MAX_MEMBERS: "2", TWEETER_LOAD_PAUSE_MS: "0",
    TWEETER_LOAD_STATE: join(directory, "state.json"), ...overrides },
});

it("bundles the runner, calls the real client over local HTTP, resumes and verifies without leaking credentials", async () => {
  const partial = await command({ TWEETER_LOAD_MAX_MEMBERS: "1" });
  expect(partial.stdout).toContain('"graphVerified":false');
  expect(users.size).toBe(2); expect(followers.size).toBe(1);
  const full = await command();
  expect(full.stdout).toContain('"graphVerified":true');
  expect(users.size).toBe(3); expect(followers.size).toBe(2);
  const state = JSON.parse(await readFile(join(directory, "state.json"), "utf8"));
  expect(state.nextMember).toBe(2); expect(state.verifiedAt).toBeTruthy();
  expect((await stat(join(directory, "state.json"))).mode & 0o777).toBe(0o600);
  expect(full.stdout + full.stderr).not.toContain(state.password);
  expect(full.stdout + full.stderr).not.toContain("authToken");
  const again = await command();
  expect(again.stdout).toContain('"graphVerified":true');
  expect(users.size).toBe(3); expect(followers.size).toBe(2);
  await expect(stat(join(directory, "state.json.lock"))).rejects.toMatchObject({ code: "ENOENT" });
}, 15_000);

it("shows help without a readiness claim and rejects missing readiness, in-repository state and locked state before requests", async () => {
  const before = requests;
  expect((await command({ TWEETER_HISTORY_WRITERS_READY: "" }, ["--help"])).stdout).toContain("TWEETER_LOAD_SCOPE");
  await expect(command({ TWEETER_HISTORY_WRITERS_READY: "" })).rejects.toMatchObject({ code: 1 });
  await expect(command({ TWEETER_LOAD_CONCURRENCY: "8", TWEETER_LOAD_QUEUES_DRAINED: "" })).rejects.toMatchObject({ code: 1 });
  await expect(command({ TWEETER_LOAD_CONCURRENCY: "9" })).rejects.toMatchObject({ code: 1 });
  await expect(command({ TWEETER_LOAD_STATE: join(root, "fixture-state.json") })).rejects.toMatchObject({ code: 1 });
  await writeFile(join(directory, "state.json.lock"), "active runner", { mode: 0o600 });
  await expect(command()).rejects.toMatchObject({ code: 1, stderr: expect.stringContaining("EEXIST") });
  expect(requests).toBe(before);
}, 15_000);
