import { Status } from "tweeter-shared";
import { StatusService } from "../../../model.service/StatusService";
import { PagedItemPresenter } from "../PagedItemPresenter";

export abstract class StatusItemPresenter extends PagedItemPresenter<Status, StatusService> {
  protected itemServiceFactory() {
    return new StatusService();
  }
}
