import { AuthToken, User, FakeData } from "tweeter-shared";
import { useMessageActions } from "../../toaster/MessageHooks";
import { useUserInfo, useUserInfoActions } from "../../userInfo/UserInfoHooks";
import { useNavigate } from "react-router-dom";


export const useUserNavigation = (): (
  (event: React.MouseEvent<Element, MouseEvent>) => Promise<void>
) => {
  const { displayedUser, authToken } = useUserInfo();
  const { setDisplayedUser } = useUserInfoActions();
  const { displayErrorMessage } = useMessageActions();

  const navigate = useNavigate();

  const navigateToUser = async (event: React.MouseEvent): Promise<void> => {
    event.preventDefault();

    try {
      const alias = extractAlias(event.target.toString());
      const featurePath = extractFeaturePath(event.target.toString());
      console.log(featurePath);

      const toUser = await getUser(authToken!, alias);

      if (toUser) {
        if (!toUser.equals(displayedUser!)) {
          setDisplayedUser(toUser);

          navigate(`${featurePath}/${toUser.alias}`);
        }
      }
    } catch (error) {
      displayErrorMessage(
        `Failed to get user because of exception: ${error}`,
      );
    }
  };

  const extractAlias = (value: string): string => {
    const index = value.indexOf("@");
    return value.substring(index);
  };

  const extractFeaturePath = (value: string): string => {
    const path = value.match(/\/\/[^\/]+(\/[a-zA-Z+\-]+)\//);

    if (path === null || path[1] === undefined)
      throw new Error("Malformed URL");

    return path[1];
  }

  const getUser = async (
    authToken: AuthToken,
    alias: string
  ): Promise<User | null> => {
    // TODO: Replace with the result of calling server
    return FakeData.instance.findUserByAlias(alias);
  };


  return navigateToUser;
}
