// AI-assisted: see AI-ATTRIBUTION.md
import { ProfileImage } from "./Records";
export const MAX_PROFILE_IMAGE_BYTES = 2 * 1024 * 1024;
export interface ProfileImageDAO {
  /** Returns both a display URL and an opaque handle for compensating cleanup. */
  put(image: ProfileImage): Promise<{ key: string; url: string }>;
  delete(key: string): Promise<void>;
}
