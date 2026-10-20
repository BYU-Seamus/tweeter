export interface Observer {
  displayErrorMessage: (message: string) => void;
}

export interface MessageObserver extends Observer {
  displayInfoMessage: (message: string, duration: number, bootstrapClasses?: string | undefined) => string;
  deleteMessage: (messageId: string) => void;
}

export interface NavigationObserver {
  navigate: (to: string) => void;
}

export interface LoadingObserver {
  setLoading: (loading: boolean) => void;
}

export abstract class Presenter<O extends Observer> {
  public constructor(
    private _observer: O
  ) { }

  protected async doFailureReportingOperation(
    operation: () => Promise<void>,
    operationDescription: string,
    cleanup: () => void = () => {}
  ) {
    try {
      await operation();
    } catch (error) {
      this.observer.displayErrorMessage(
        `Failed to do ${operationDescription} because of exception: ${error}`
      );
    } finally {
      cleanup();
    }
  }

  protected get observer() {
    return this._observer;
  }
}
