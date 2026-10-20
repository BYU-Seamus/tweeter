import { AuthToken, Status, User } from "tweeter-shared";
import { StatusService } from "../model.service/StatusService";
import { MessageObserver, Presenter } from "./Presenter";
import { LoadingObserver, LoadingPresenter } from "./LoadingPresenter";

export interface PostStatusObserver extends MessageObserver, LoadingObserver {
  setPost: (post: string) => void;
}

export class PostStatusPresenter extends LoadingPresenter<PostStatusObserver> {
  private statusService: StatusService;

  public constructor(
    observer: PostStatusObserver
  ) {
    super(observer);
    this.statusService = new StatusService();
  }
  public async submitPost(
    post: string,
    currentUser: User,
    authToken: AuthToken,
  ) {
    var postingStatusMessageId = "";

    await this.doLoadingOperation(async () => {
      postingStatusMessageId = this.observer.displayInfoMessage(
        "Posting status...",
        0,
      );

      const status = new Status(post, currentUser, Date.now());

      await this.statusService.postStatus(authToken, status);

      this.observer.setPost("");
      this.observer.displayInfoMessage("Status posted!", 2000);
    }, "post status", () => {
      this.observer.deleteMessage(postingStatusMessageId);
    });
  }

  public clearPost() {
    this.observer.setPost("");
  }
}
