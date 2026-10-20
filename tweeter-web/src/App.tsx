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
import StatusItemScroller from "./components/item/statusItem/StatusItemScroller";
import UserItemScroller from "./components/item/userItem/UserItemScroller";
import { FolloweePresenter } from "./presenter/Paged/UserItem/FolloweePresenter";
import { FollowerPresenter } from "./presenter/Paged/UserItem/FollowerPresenter";
import { FeedPresenter } from "./presenter/Paged/StatusItem/FeedPresenter";
import { StoryPresenter } from "./presenter/Paged/StatusItem/StoryPresenter";
import { PagedItemObserver } from "./presenter/Paged/PagedItemPresenter";
import { Status, User } from "tweeter-shared";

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

  return (
    <Routes>
      <Route element={<MainLayout />}>
        <Route index element={<Navigate to={`/feed/${displayedUser!.alias}`} />} />
        <Route path="feed/:displayedUser" element={
          <StatusItemScroller
            key={`feed-${displayedUser!.alias}`}
            featurePath="/feed"
            presenterFactory={(observer: PagedItemObserver<Status>) => new FeedPresenter(observer)}
          />
        } />
        <Route path="story/:displayedUser" element={
          <StatusItemScroller
            key={`story-${displayedUser!.alias}`}
            featurePath="/story"
            presenterFactory={(observer: PagedItemObserver<Status>) => new StoryPresenter(observer)}
          />
        } />
        <Route path="followees/:displayedUser" element={
          <UserItemScroller
            key={`followees-${displayedUser!.alias}`}
            featurePath="/followees"
            presenterFactory={(observer: PagedItemObserver<User>) => new FolloweePresenter(observer)}
          />
        } />
        <Route path="followers/:displayedUser" element={
          <UserItemScroller
            key={`followers-${displayedUser!.alias}`}
            featurePath="/followers"
            presenterFactory={(observer: PagedItemObserver<User>) => new FollowerPresenter(observer)}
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
