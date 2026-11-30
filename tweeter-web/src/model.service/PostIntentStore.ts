// AI-assisted: see AI-ATTRIBUTION.md
/** Keep pending intent IDs across retries and tab reloads, without storing tokens. */
export interface PostIntent { requestId: string; post: string; }
export class PostIntentStore {
  private storageFailed = false;
  private readonly memory = new Map<string, PostIntent[]>();
  constructor(private readonly storage: Pick<Storage, "getItem" | "setItem"> | null = PostIntentStore.browserStorage(),
    private readonly newId: () => string = () => typeof crypto.randomUUID === "function" ? crypto.randomUUID()
      : Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, "0")).join("")) {}
  private static browserStorage(): Storage | null {
    try { return typeof sessionStorage === "undefined" ? null : sessionStorage; } catch { return null; }
  }
  private read(alias: string): PostIntent[] {
    if (this.storageFailed) return this.memory.get(alias) ?? [];
    try {
      const value: unknown = JSON.parse(this.storage?.getItem(`tweeter.pendingPosts:${alias}`) ?? "null");
      if (Array.isArray(value) && value.every(entry => typeof entry?.requestId === "string" && typeof entry?.post === "string")) return value;
    } catch { this.storageFailed = true; }
    return this.memory.get(alias) ?? [];
  }
  private write(alias: string, intents: PostIntent[]) {
    this.memory.set(alias, intents);
    if (this.storageFailed) return;
    try { this.storage?.setItem(`tweeter.pendingPosts:${alias}`, JSON.stringify(intents)); }
    catch { this.storageFailed = true; }
  }
  begin(alias: string, post: string): PostIntent {
    const intents = this.read(alias);
    const existing = intents.find(intent => intent.post === post);
    if (existing) return existing;
    const intent = { requestId: this.newId(), post };
    this.write(alias, [...intents, intent]);
    return intent;
  }
  complete(alias: string, requestId: string): void {
    this.write(alias, this.read(alias).filter(intent => intent.requestId !== requestId));
  }
}
