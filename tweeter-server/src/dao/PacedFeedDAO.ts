// AI-assisted: see AI-ATTRIBUTION.md
import { FeedDAO } from "./FeedDAO";
import { StoredStatus, TimelinePageRequest } from "./Records";

/** Bound each worker's write demand; DynamoDB retries still handle lower capacity. */
export class PacedFeedDAO implements FeedDAO {
  constructor(private readonly delegate: FeedDAO, private readonly unitsPerSecond: number,
    private readonly pause: (ms: number) => Promise<void> = ms => new Promise(resolve => setTimeout(resolve, ms)),
    private readonly now: () => number = () => performance.now()) {
    if (!Number.isFinite(unitsPerSecond) || unitsPerSecond <= 0) throw new Error("Invalid feed write rate");
  }
  async deliver(aliases: readonly string[], status: StoredStatus): Promise<void> {
    const started = this.now();
    // JSON plus map overhead conservatively bounds this fixed DynamoDB item shape.
    // Count UTF-8 bytes and round each recipient's item separately to whole WCUs.
    const units = [...new Set(aliases)].reduce((total, ownerAlias) => total + Math.ceil(
      (Buffer.byteLength(JSON.stringify({ ownerAlias, statusKey: status.id, status }), "utf8") + 32) / 1024), 0);
    await this.delegate.deliver(aliases, status);
    const wait = units * 1000 / this.unitsPerSecond - (this.now() - started);
    if (wait > 0) await this.pause(wait);
  }
  page(alias: string, request: TimelinePageRequest) { return this.delegate.page(alias, request); }
}
