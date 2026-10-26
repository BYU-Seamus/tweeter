import { AuthToken } from "tweeter-shared";
import { AppNavbarObserver, AppNavbarPresenter } from "../../../src/presenter/Auth/AppNavbarPresenter"
import { anything, instance, mock, spy, verify, when } from "@typestrong/ts-mockito";
import { UserService } from "../../../src/model.service/UserService";

describe("AppNavbarPresenter", () => {
  let mockAppNavbarObserver: AppNavbarObserver;
  let appNavbarPresenter: AppNavbarPresenter;
  let mockService: UserService;

  const authToken = new AuthToken("abc123", Date.now());
  const messageId: string = "messageId123";
  beforeEach(() => {
    mockAppNavbarObserver = mock<AppNavbarObserver>();
    const mockAppNavbarObserverInstance = instance(mockAppNavbarObserver);
    when(mockAppNavbarObserver.displayInfoMessage(anything(), 0)).thenReturn(messageId);

    const appNavbarPresenterSpy = spy(new AppNavbarPresenter(mockAppNavbarObserverInstance));
    appNavbarPresenter = instance(appNavbarPresenterSpy);

    mockService = mock<UserService>();
    when(appNavbarPresenterSpy.userService).thenReturn(instance(mockService));
  });

  it("tells the view to display a logging out message", async () => {
    await appNavbarPresenter.logOut(authToken);
    verify(mockAppNavbarObserver.displayInfoMessage("Logging Out...", 0)).once();
  });

  it("calls logout on the user service with the correct auth token", async () => {
    await appNavbarPresenter.logOut(authToken);
    verify(mockService.logout(authToken)).once();
  });

  it("tells the view to clear the info message that was displayed previously, clear the user info, and navigate to the login page when logout is successful", async () => {
    await appNavbarPresenter.logOut(authToken);

    verify(mockAppNavbarObserver.deleteMessage(messageId)).once();
    verify(mockAppNavbarObserver.clearUserInfo()).once();
    verify(mockAppNavbarObserver.navigate("/login")).once();

    verify(mockAppNavbarObserver.displayErrorMessage(anything())).never();
  });

  it("tells the view to display an error message and does not tell it to clear the info message, clear the user info or navigate to the login page when logout is unsuccessful", async () => {
    let error = new Error("An error occured");
    when(mockService.logout(anything())).thenThrow(error);

    await appNavbarPresenter.logOut(authToken);

    verify(mockAppNavbarObserver.displayErrorMessage(`Failed to do log user out because of exception: ${error}`)).once();
    verify(mockAppNavbarObserver.deleteMessage(anything())).never();
    verify(mockAppNavbarObserver.clearUserInfo()).never();
    verify(mockAppNavbarObserver.navigate("/login")).never();
  });
});

