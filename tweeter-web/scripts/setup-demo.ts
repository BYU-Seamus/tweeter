// AI-assisted: see AI-ATTRIBUTION.md
import { randomBytes } from "node:crypto";
import { readFile, writeFile, chmod } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { Dto } from "tweeter-shared";
import { Account, apiUrl, auth, eventually, facade, png, post, selected, timeline } from "../integration/LiveFixture";

async function main() {
  const scope = process.env.TWEETER_DEMO_SCOPE ?? "persistent-demo";
  if (!/^[A-Za-z0-9-]{1,32}$/.test(scope)) throw new Error("TWEETER_DEMO_SCOPE must contain 1–32 letters, digits or hyphens");
  const path = process.env.TWEETER_DEMO_STATE ?? join(tmpdir(), `tweeter-demo-${scope}.json`);
  let previous: { apiUrl?: string; scope?: string; password?: string } = {};
  try { previous = JSON.parse(await readFile(path, "utf8")); } catch (error) { if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error; }
  if (previous.apiUrl && (previous.apiUrl !== apiUrl || previous.scope !== scope)) throw new Error("Demo state belongs to a different API/scope");
  if (previous.password && process.env.TWEETER_DEMO_PASSWORD && previous.password !== process.env.TWEETER_DEMO_PASSWORD) {
    throw new Error("Demo password differs from the saved state; choose a new scope/state file for different credentials");
  }
  const password = process.env.TWEETER_DEMO_PASSWORD ?? previous.password ?? randomBytes(24).toString("base64url");
  const pause = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
  // Transactions charge two writes per account counter. Pace this fixture for
  // the deliberately small 1-WCU tables; never raise shared capacity for setup.
  async function retry<T>(label: string, operation: () => Promise<T>): Promise<T> {
    const until = Date.now() + 90_000;
    for (;;) {
      try { return await operation(); }
      catch (error) {
        const status = (error as { statusCode?: number }).statusCode;
        if (![429, 500, 503].includes(status ?? 0) || Date.now() >= until) {
          if (error instanceof Error) error.message = `${label}: ${error.message}`;
          throw error;
        }
        console.log(`${label}: retrying transient HTTP ${status}`);
        await pause(5000);
      }
    }
  }
  // Save credentials before the first account write so interrupted setup is resumable.
  await writeFile(path, JSON.stringify({ apiUrl, scope, password }, null, 2), { mode: 0o600 });
  await chmod(path, 0o600);
  async function account(name: string): Promise<Account> {
    const alias = `@demo-${scope}-${name}`;
    try { const [user, token] = await retry(`Login ${alias}`, () => facade.login({ alias, password })); return { user, token }; }
    catch (error) { if ((error as { statusCode?: number }).statusCode !== 401) throw error; }
    const [user, token] = await facade.register({ alias, password, firstName: "Demo", lastName: name, imageStringBase64: png, imageFileExtension: "png" });
    return { user, token };
  }
  const writer = await account("writer"), reader = await account("reader"), members: Account[] = [];
  for (let i = 0; i < 26; i++) members.push(await account(`member-${String(i).padStart(2, "0")}`));
  console.log("Demo accounts ready");
  async function follow(actor: Account, target: Account) {
    await retry(`Follow ${actor.user.alias} -> ${target.user.alias}`, async () => {
      // A failed response can follow a committed transaction. Reconcile the
      // strong edge before retrying instead of issuing a blind duplicate write.
      const exists = await facade.getIsFollowerStatus({ ...selected(actor, actor.user), selectedUser: Dto.user(target.user) });
      if (!exists) { await facade.follow(selected(actor, target.user)); await pause(4500); }
    });
  }
  for (const member of members) await follow(member, writer);
  await follow(reader, writer);
  for (const member of members.slice(0, 11)) await follow(reader, member);
  console.log("Demo relationships ready");
  await eventually(() => facade.loadMoreFollowers({ ...auth(writer), userAlias: writer.user.alias, pageSize: 100, lastUser: null }),
    ([users]) => members.every(member => users.some(user => user.alias === member.user.alias)) && users.some(user => user.alias === reader.user.alias));
  for (let i = 0; i < 12; i++) {
    await retry(`Post ${i + 1}`, () => post(writer, `Demo ${scope} post ${i + 1}\nhttps://byu.edu`, `demo-${scope}-post-${String(i).padStart(2, "0")}`));
    await pause(5000);
  }
  console.log("Demo posts ready");
  const story = await retry("Story pages", () => timeline(writer, "story")), feed = await retry("Feed pages", () => timeline(reader, "feed"));
  if (story.length < 12 || feed.length < 12) throw new Error("Demo needs at least twelve persistent story/feed items");
  async function relationships(owner: Account, followers: boolean) {
    const aliases: string[] = [];
    let lastUser: ReturnType<typeof Dto.user> | null = null;
    for (let page = 0; page < 100; page++) {
      const [users, more] = await retry("Relationship page", () => facade[followers ? "loadMoreFollowers" : "loadMoreFollowees"]({
        ...auth(owner), userAlias: owner.user.alias, pageSize: 5, lastUser }));
      aliases.push(...users.map(user => user.alias));
      if (!more) return aliases;
      if (!users.length) throw new Error("Empty nonterminal relationship page");
      lastUser = Dto.user(users[users.length - 1]);
    }
    throw new Error("Relationship pagination exceeded its bound");
  }
  const followers = await relationships(writer, true), followees = await relationships(reader, false);
  const expectedFollowers = [...members.map(member => member.user.alias), reader.user.alias].sort();
  const expectedFollowees = [writer.user.alias, ...members.slice(0, 11).map(member => member.user.alias)].sort();
  if (JSON.stringify(followers) !== JSON.stringify(expectedFollowers) || JSON.stringify(followees) !== JSON.stringify(expectedFollowees)) {
    throw new Error("Demo relationship pages contain missing, duplicate or unexpected aliases");
  }
  if (await retry("Follower count", () => facade.getFollowerCount(selected(writer, writer.user))) !== 27 ||
    await retry("Followee count", () => facade.getFolloweeCount(selected(reader, reader.user))) !== 12) {
    throw new Error("Demo relationship counts do not match the stored graph");
  }
  await writeFile(path, JSON.stringify({ apiUrl, scope, password, writerAlias: writer.user.alias, readerAlias: reader.user.alias,
    memberAliases: members.map(member => member.user.alias), storyItems: story.length, feedItems: feed.length, updatedAt: new Date().toISOString() }, null, 2), { mode: 0o600 });
  for (const value of [writer, reader, ...members]) {
    await retry(`Logout ${value.user.alias}`, async () => {
      try { await facade.logout(auth(value)); }
      catch (error) { if ((error as { statusCode?: number }).statusCode !== 401) throw error; }
    });
    await pause(1000);
  }
  console.log(JSON.stringify({ scope, writerAlias: writer.user.alias, readerAlias: reader.user.alias, storyItems: story.length, feedItems: feed.length, privateStateFile: path }));
}
main().catch(error => { console.error(`Demo setup failed (${(error as { statusCode?: number }).statusCode ?? "network"}): ${error instanceof Error ? error.message : "Unknown error"}`); process.exitCode = 1; });
