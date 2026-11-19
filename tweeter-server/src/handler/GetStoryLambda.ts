// AI-assisted: see AI-ATTRIBUTION.md
import { statusHandler } from "./StatusHandler";
import { getServices } from "./Services";

export const handler = statusHandler("story", getServices().status);
