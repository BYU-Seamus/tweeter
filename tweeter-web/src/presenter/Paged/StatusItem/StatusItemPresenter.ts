import { Status } from "tweeter-shared";
import { StatusService } from "../../../model.service/StatusService";
import { PagedItemObserver, PagedItemPresenter } from "../PagedItemPresenter";

export abstract class StatusItemPresenter extends PagedItemPresenter<Status> {
  private _statusService: StatusService;

  public constructor(observer: PagedItemObserver<Status>) {
    super(observer);
    this._statusService = new StatusService();
  }

  protected get statusService(): StatusService {
    return this._statusService;
  }
}
