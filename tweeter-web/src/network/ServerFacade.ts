// AI-assisted: see AI-ATTRIBUTION.md
import { ClientCommunicator } from "./ClientCommunicator";

declare const process: { env: { VITE_API_URL?: string } };

export class ServerFacade {
  protected readonly communicator: ClientCommunicator;
  public constructor(serverUrl = process.env.VITE_API_URL, communicator?: ClientCommunicator) {
    this.communicator = communicator ?? new ClientCommunicator(serverUrl);
  }
}
