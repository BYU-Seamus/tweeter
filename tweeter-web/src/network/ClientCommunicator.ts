// AI-assisted: see AI-ATTRIBUTION.md
import { TweeterRequest, TweeterResponse } from "tweeter-shared";

export class ClientCommunicator {
  public constructor(private readonly serverUrl?: string) {}

  public async doPost<REQ extends TweeterRequest, RES extends TweeterResponse>(request: REQ, endpoint: string): Promise<RES> {
    if (!this.serverUrl?.trim()) throw new Error("Set VITE_API_URL to the deployed API URL");
    const response = await fetch(`${this.serverUrl.replace(/\/$/, "")}${endpoint}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(request),
    });
    let body: RES;
    try { body = await response.json(); }
    catch { throw new Error(`Server returned an invalid response (${response.status})`); }
    if (!body || typeof body !== "object") throw new Error(`Server returned an invalid response (${response.status})`);
    if (!response.ok || body.success !== true) {
      throw new Error(body.message || `Request failed (${response.status})`);
    }
    return body;
  }
}
