// AI-assisted: see AI-ATTRIBUTION.md
export interface WorkRecord { readonly messageId: string; readonly body: string; }
export interface WorkFailure { readonly messageId: string; readonly error: unknown; }

/** Shared by both queue protocols; the future Lambda adapters must report these failures. */
export async function handleWorkRecords<T>(records: readonly WorkRecord[], decode: (value: unknown) => T,
  process: (reference: T) => Promise<void>): Promise<WorkFailure[]> {
  const failures: WorkFailure[] = [];
  for (const record of records) {
    try { await process(decode(JSON.parse(record.body))); }
    catch (error) { failures.push({ messageId: record.messageId, error }); }
  }
  return failures;
}
