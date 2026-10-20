export interface Observer {
  displayErrorMessage: (message: string) => void;
}

export abstract class Presenter<O extends Observer> {
  public constructor(
    private _observer: O
  ) {}

  protected async doFailureReportingOperation(operation: () => Promise<void>, operationDescription: string) {
    try {
      await operation();
    } catch (error) {
      this.observer.displayErrorMessage(
        `Failed to do ${operationDescription} because of exception: ${error}`
      );
    }
  }

  protected get observer() {
      return this._observer;
  }
}
