// AI-assisted: see AI-ATTRIBUTION.md
import { PostWorkReference } from "../queue/PostWorkReference";

export interface PostingWorkProcessor { deliver(reference: PostWorkReference): Promise<void>; }
export interface PostingWorkRecord { readonly messageId: string; readonly body: string; }
export interface PostingWorkFailure { readonly messageId: string; readonly error: unknown; }

/** Transport boundary. A future Lambda adapter must report these failures to its event source. */
export class PostingWorkHandler {
  constructor(private readonly delivery: PostingWorkProcessor) {}

  async handle(records: readonly PostingWorkRecord[]): Promise<PostingWorkFailure[]> {
    const failures: PostingWorkFailure[] = [];
    for (const record of records) {
      try {
        const reference = PostWorkReference.from(JSON.parse(record.body));
        await this.delivery.deliver(reference);
      } catch (error) {
        failures.push({ messageId: record.messageId, error });
      }
    }
    return failures;
  }
}
