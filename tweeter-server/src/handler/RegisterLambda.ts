// AI-assisted: see AI-ATTRIBUTION.md
import { userHandler } from "./UserHandler";
import { getServices } from "./Services";

export const handler = userHandler("register", getServices().user);
