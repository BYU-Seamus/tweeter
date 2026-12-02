// AI-assisted: see AI-ATTRIBUTION.md
import { followHandler } from "./FollowHandler";
import { getServices } from "./Services";

export const handler = followHandler("followee-count", getServices().follow);
