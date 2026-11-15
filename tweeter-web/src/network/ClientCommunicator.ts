// AI-assisted: see AI-ATTRIBUTION.md
import { TweeterRequest, TweeterResponse } from "tweeter-shared";

export class ClientCommunicator {
  public constructor(private readonly serverUrl: string) {}

  public async doPost<REQ extends TweeterRequest, RES extends TweeterResponse>(
    request: REQ, endpoint: string,
  ): Promise<RES> {
    if (!this.serverUrl) { throw new Error("Configure VITE_SERVER_URL before contacting the server"); }
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    try {
      const response = await fetch(this.serverUrl.replace(/\/$/, "") + endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(request),
        signal: controller.signal,
      });
      const body: unknown = await response.json();
      if (!body || typeof body !== "object" || !("success" in body) || typeof body.success !== "boolean") {
        throw new Error("Server returned an invalid response");
      }
      const result = body as RES;
      if (!response.ok || !result.success) {
        throw new Error(result.message || `Server request failed (${response.status})`);
      }
      return result;
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") { throw new Error("Server request timed out"); }
      throw new Error(`Client communicator POST failed: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      clearTimeout(timeout);
    }
  }
}
