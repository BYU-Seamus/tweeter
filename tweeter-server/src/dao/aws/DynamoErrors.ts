// AI-assisted: see AI-ATTRIBUTION.md
import { ConflictError, StorageError } from "../Errors";

export function conditionalFailure(error: unknown): boolean {
  return error instanceof Error && error.name === "ConditionalCheckFailedException";
}
export async function storageCall<T>(operation: () => Promise<T>): Promise<T> {
  try { return await operation(); }
  catch (error) {
    if (conditionalFailure(error)) throw new ConflictError("The stored record already exists or changed");
    if (error instanceof ConflictError || error instanceof StorageError) throw error;
    // Do not expose table names, SDK details, or request data to service consumers.
    throw new StorageError("Storage operation failed");
  }
}
