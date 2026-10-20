import { User } from "tweeter-shared";
import { FollowService } from "../../../model.service/FollowService";
import { PagedItemPresenter } from "../PagedItemPresenter";

export abstract class UserItemPresenter extends PagedItemPresenter<User, FollowService> {
  protected itemServiceFactory() {
    return new FollowService();
  }
}
