import { useMessageActions } from "../../toaster/MessageHooks";
import { useUserInfo, useUserInfoActions } from "../../userInfo/UserInfoHooks";
import { useNavigate } from "react-router-dom";
import { UserNavigationObserver, UserNavigationPresenter } from "../../../presenter/UserNavigationPresenter";
import { useRef } from "react";


export const useUserNavigation = (): (
  (event: React.MouseEvent<Element, MouseEvent>) => Promise<void>
) => {
  const { displayedUser, authToken } = useUserInfo();
  const { setDisplayedUser } = useUserInfoActions();
  const { displayErrorMessage } = useMessageActions();

  const navigate = useNavigate();

  const observer: UserNavigationObserver = {
    setDisplayedUser: setDisplayedUser,
    navigate(path: string) {
      navigate(path);
    },
    displayErrorMessage: displayErrorMessage,
  };

  const presenterRef = useRef<UserNavigationPresenter | null>(null);
  if (!presenterRef.current) {
    presenterRef.current = new UserNavigationPresenter(observer);
  }

  const navigateToUser = async (event: React.MouseEvent): Promise<void> => {
    event.preventDefault();

    presenterRef.current!.navigateToUser(
      event.target.toString(),
      authToken!,
      displayedUser!
    );
  };

  return navigateToUser;
}
