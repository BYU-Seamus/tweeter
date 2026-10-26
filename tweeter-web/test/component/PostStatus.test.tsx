import { MemoryRouter } from "react-router-dom";
import PostStatus from "../../src/components/postStatus/PostStatus"
import { render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import "@testing-library/jest-dom";

import { instance, mock, verify } from "@typestrong/ts-mockito";
import { AuthToken, User } from "tweeter-shared";
import { useUserInfo } from "../../src/components/userInfo/UserInfoHooks";
import { PostStatusPresenter } from "../../src/presenter/PostStatusPresenter";

jest.mock("../../src/components/userInfo/UserInfoHooks", () => ({
  ...jest.requireActual("../../src/components/userInfo/UserInfoHooks"),
  __esModule: true,
  useUserInfo: jest.fn(),
}));

describe("PostStatus Component", () => {
  let mockUser: User;
  let mockAuthToken: AuthToken;

  beforeAll(() => {
    mockUser = instance(mock<User>());
    mockAuthToken = instance(mock<AuthToken>());

    (useUserInfo as jest.Mock).mockReturnValue({
      currentUser: mockUser,
      authToken: mockAuthToken,
    });
  });

  it("starts with the Post Status and Clear buttons disabled", () => {
    const { postStatusButton, clearButton } = renderPostStatusAndGetElements();
    expect(postStatusButton).toBeDisabled();
    expect(clearButton).toBeDisabled();
  });

  it("enables both buttons when there is text in the status field", async () => {
    const { user, postStatusButton, clearButton, statusTextField } = renderPostStatusAndGetElements();

    await user.type(statusTextField, "abc");

    expect(postStatusButton).toBeEnabled();
    expect(clearButton).toBeEnabled();
  })

  it("disables both buttons when the text in the status field is cleared", async () => {
    const { user, postStatusButton, clearButton, statusTextField } = renderPostStatusAndGetElements();

    await user.type(statusTextField, "abc");
    expect(postStatusButton).toBeEnabled();
    expect(clearButton).toBeEnabled();

    await user.clear(statusTextField);
    expect(postStatusButton).toBeDisabled();
    expect(clearButton).toBeDisabled();
  });

  it("calls the presenter's postStatus (submitPost) method with correct parameters when the Post Status button is pressed", async () => {
    const mockPresenter = mock<PostStatusPresenter>();
    const mockPresenterInstance = instance(mockPresenter);

    const { user, postStatusButton, statusTextField } = renderPostStatusAndGetElements(mockPresenterInstance);

    const status: string = "my status!";

    await user.type(statusTextField, status);
    await user.click(postStatusButton);
    verify(mockPresenter.submitPost(status, mockUser, mockAuthToken)).once();
  });
});

function renderPostStatus(presenter?: PostStatusPresenter) {
  return render(
    <MemoryRouter>
      {
        !!presenter ? (
          <PostStatus presenter={presenter} />
        ) : (
          <PostStatus />
        )
      }
    </MemoryRouter>
  );
}

function renderPostStatusAndGetElements(presenter?: PostStatusPresenter) {
  const user = userEvent.setup();

  renderPostStatus(presenter);

  const postStatusButton = screen.getByRole("button", { name: /Post Status/i });
  const clearButton = screen.getByRole("button", { name: /Clear/i });
  const statusTextField = screen.getByLabelText("status");

  return { user, postStatusButton, clearButton, statusTextField }
}
