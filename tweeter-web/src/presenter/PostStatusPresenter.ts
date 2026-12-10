// AI-assisted: see AI-ATTRIBUTION.md
import { AuthToken, Status, User } from "tweeter-shared";
import { StatusService } from "../model.service/StatusService";
import { MessageObserver } from "./Presenter";
import { LoadingObserver, LoadingPresenter } from "./LoadingPresenter";

export interface PostStatusObserver extends MessageObserver, LoadingObserver {
  setPost: (post: string) => void;
}

export class PostStatusPresenter extends LoadingPresenter<PostStatusObserver> {
  private _statusService: StatusService;

  public constructor(
    observer: PostStatusObserver,
    statusService = new StatusService(),
  ) {
    super(observer);
    this._statusService = statusService;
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
      this.observer.displayInfoMessage("Successfully Posted!", 2000);
    }, "post status", () => {
      this.observer.deleteMessage(postingStatusMessageId);
    });
  }

  public clearPost() {
    this.observer.setPost("");
  }

  public get statusService(): StatusService {
    return this._statusService;
  }
}
