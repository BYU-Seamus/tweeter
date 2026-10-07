import "./App.css";
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
} from "react-router-dom";
import Login from "./components/authentication/login/Login";
import Register from "./components/authentication/register/Register";
import MainLayout from "./components/mainLayout/MainLayout";
import Toaster from "./components/toaster/Toaster";
import { useUserInfo } from "./components/userInfo/UserInfoHooks";
import StatusItemScroller from "./components/statusItem/StatusItemScroller";
import UserItemScroller from "./components/userItem/UserItemScroller";
import { AuthToken, Status, FakeData, User } from "tweeter-shared";
import { FolloweePresenter } from "./presenter/FolloweePresenter";
import { UserItemObserver } from "./presenter/UserItemPresenter";
import { FollowerPresenter } from "./presenter/FollowerPresenter";

const App = () => {
  const { currentUser, authToken } = useUserInfo();

  const isAuthenticated = (): boolean => {
    return !!currentUser && !!authToken;
  };

  return (
    <div>
      <Toaster position="top-right" />
      <BrowserRouter>
        {isAuthenticated() ? (
          <AuthenticatedRoutes />
        ) : (
          <UnauthenticatedRoutes />
        )}
      </BrowserRouter>
    </div>
  );
};

const AuthenticatedRoutes = () => {
  const { displayedUser } = useUserInfo();

  const loadMoreFeedItems = async (
    authToken: AuthToken,
    userAlias: string,
    pageSize: number,
    lastItem: Status | null
  ): Promise<[Status[], boolean]> => {
    // TODO: Replace with the result of calling server
    return FakeData.instance.getPageOfStatuses(lastItem, pageSize);
  };

  const loadMoreStoryItems = async (
    authToken: AuthToken,
    userAlias: string,
    pageSize: number,
    lastItem: Status | null
  ): Promise<[Status[], boolean]> => {
    // TODO: Replace with the result of calling server
    return FakeData.instance.getPageOfStatuses(lastItem, pageSize);
  };

  return (
    <Routes>
      <Route element={<MainLayout />}>
        <Route index element={<Navigate to={`/feed/${displayedUser!.alias}`} />} />
        <Route path="feed/:displayedUser" element={
          <StatusItemScroller
            key={`feed-${displayedUser!.alias}`}
            loadMore={loadMoreFeedItems}
            featurePath="/feed"
          />
        } />
        <Route path="story/:displayedUser" element={
          <StatusItemScroller
            key={`story-${displayedUser!.alias}`}
            loadMore={loadMoreStoryItems}
            featurePath="/story"
          />
        } />
        <Route path="followees/:displayedUser" element={
          <UserItemScroller
            key={`followees-${displayedUser!.alias}`}
            featurePath="/followees"
            presenterFactory={(observer: UserItemObserver) => new FolloweePresenter(observer)}
          />
        } />
        <Route path="followers/:displayedUser" element={
          <UserItemScroller
            key={`followers-${displayedUser!.alias}`}
            featurePath="/followers"
            presenterFactory={(observer: UserItemObserver) => new FollowerPresenter(observer)}
          />
        } />
        <Route path="logout" element={<Navigate to="/login" />} />
        <Route path="*" element={<Navigate to={`/feed/${displayedUser!.alias}`} />} />
      </Route>
    </Routes>
  );
};

const UnauthenticatedRoutes = () => {
  const location = useLocation();

  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="*" element={<Login originalUrl={location.pathname} />} />
    </Routes>
  );
};

export default App;
