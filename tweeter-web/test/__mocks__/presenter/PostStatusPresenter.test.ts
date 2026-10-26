import { AuthToken, Status, User } from "tweeter-shared";
import { PostStatusObserver, PostStatusPresenter } from "../../../src/presenter/PostStatusPresenter";
import { anything, capture, instance, mock, spy, verify, when } from "@typestrong/ts-mockito";
import { UserService } from "../../../src/model.service/UserService";
import { StatusService } from "../../../src/model.service/StatusService";

describe("PostStatusPresenter", () => {
  let mockPostStatusObserver: PostStatusObserver;
  let postStatusPresenter: PostStatusPresenter;
  let mockService: StatusService;

  const post: string = "This is my test post!";
  const authToken = new AuthToken("abc123", Date.now());
  const user = new User("Gump", "Worsley", "gumpley", "nothing.png");

  const messageId = "messageId123";

  beforeEach(() => {
    mockPostStatusObserver = mock<PostStatusObserver>();
    const mockPostStatusObserverInstance = instance(mockPostStatusObserver);
    when(mockPostStatusObserver.displayInfoMessage(anything(), 0)).thenReturn(messageId);

    const postStatusPresenterSpy = spy(new PostStatusPresenter(mockPostStatusObserverInstance));
    postStatusPresenter = instance(postStatusPresenterSpy);

    mockService = mock<StatusService>();
    when(postStatusPresenterSpy.statusService).thenReturn(instance(mockService));
  });

  it("tells the view to display a posting status message", async () => {
    await postStatusPresenter.submitPost(post, user, authToken);
    verify(mockPostStatusObserver.displayInfoMessage("Posting status...", 0)).once();
  });

  it("calls postStatus on the post status service with the correct status string and auth token", async () => {
    await postStatusPresenter.submitPost(post, user, authToken);

    const [token, status] = capture(mockService.postStatus).last();

    expect(token).toEqual(token);
    expect(status.post).toEqual(post);
    expect(status.user).toEqual(user);
  });

  it("tells the view to clear the info message that was displayed previously, clear the post, and display a status posted message when posting is successful", async () => {
    await postStatusPresenter.submitPost(post, user, authToken);

    verify(mockPostStatusObserver.deleteMessage(messageId)).once();
    verify(mockPostStatusObserver.setPost("")).once();
    verify(mockPostStatusObserver.displayInfoMessage("Status posted!", anything())).once();

    verify(mockPostStatusObserver.displayErrorMessage(anything())).never();
  });

  it("tells the view to clear the info message and display an error message but does not tell it to clear the post or display a status posted message when posting is unsuccessful", async () => {
    let error = new Error("An error occured");
    when(mockService.postStatus(anything(), anything())).thenThrow(error);

    await postStatusPresenter.submitPost(post, user, authToken);

    verify(mockPostStatusObserver.setPost("")).never();
    verify(mockPostStatusObserver.displayInfoMessage("Status posted!", anything())).never();

    verify(mockPostStatusObserver.deleteMessage(messageId)).once();
    verify(mockPostStatusObserver.displayErrorMessage(`Failed to do post status because of exception: ${error}`)).once();
  });


})
