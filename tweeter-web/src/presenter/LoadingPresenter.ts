import { Observer, Presenter } from "./Presenter";

export interface LoadingObserver extends Observer {
  setLoading: (loading: boolean) => void;
}

export class LoadingPresenter<O extends LoadingObserver> extends Presenter<O> {
  protected async doLoadingOperation(operation: () => Promise<void>, operationDescription: string, cleanup: () => void = () => {}) {
    await this.doFailureReportingOperation(async () => {
      this.observer.setLoading(true);
      await operation();
    }, operationDescription, () => {
      cleanup();
      this.observer.setLoading(false);
    });
  }
}
