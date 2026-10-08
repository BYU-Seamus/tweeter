import { AuthToken, Status, User } from "tweeter-shared";
import { StatusService } from "../model.service/StatusService";

export interface PostStatusObserver {
  setLoading: (loading: boolean) => void;
  setPost: (post: string) => void;
  displayErrorMessage: (message: string, bootstrapClasses?: string | undefined) => string;
  displayInfoMessage: (message: string, duration: number, bootstrapClasses?: string | undefined) => string;
  deleteMessage: (messageId: string) => void;
}

export class PostStatusPresenter {
  private observer: PostStatusObserver;
  private statusService: StatusService;

  public constructor(
    observer: PostStatusObserver
  ) {
    this.observer = observer;
    this.statusService = new StatusService();
  }
  public async submitPost(
    post: string,
    currentUser: User,
    authToken: AuthToken,
  ) {
    var postingStatusMessageId = "";

    try {
      this.observer.setLoading(true);
      postingStatusMessageId = this.observer.displayInfoMessage(
        "Posting status...",
        0,
      );

      const status = new Status(post, currentUser, Date.now());

      await this.statusService.postStatus(authToken, status);

      this.observer.setPost("");
      this.observer.displayInfoMessage("Status posted!", 2000);
    } catch (error) {
      this.observer.displayErrorMessage(
        `Failed to post the status because of exception: ${error}`,
      );
    } finally {
      this.observer.deleteMessage(postingStatusMessageId);
      this.observer.setLoading(false);
    }
  }

  public clearPost() {
    this.observer.setPost("");
  }
}
