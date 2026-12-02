// AI-assisted: see AI-ATTRIBUTION.md
import { UserRecord } from "./Records";
export interface UserDAO {
  /** Fails with ConflictError if alias already exists. */
  create(user: UserRecord): Promise<void>;
  get(alias: string): Promise<UserRecord | null>;
}
