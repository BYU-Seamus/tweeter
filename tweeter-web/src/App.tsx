// AI-assisted: see AI-ATTRIBUTION.md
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
import { FolloweePresenter } from "./presenter/Paged/UserItem/FolloweePresenter";
import { FollowerPresenter } from "./presenter/Paged/UserItem/FollowerPresenter";
import { FeedPresenter } from "./presenter/Paged/StatusItem/FeedPresenter";
import { StoryPresenter } from "./presenter/Paged/StatusItem/StoryPresenter";
import { PagedItemObserver } from "./presenter/Paged/PagedItemPresenter";
import { Status, User } from "tweeter-shared";
import ItemScroller from "./components/item/ItemScroller";
import Item from "./components/item/Item";
import Post from "./components/item/Post";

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
  const { currentUser, displayedUser } = useUserInfo();

  const statusComponentFactory = (status: Status, featurePath: string) => {
    return (
      <Item user={status.user} featurePath={featurePath} >
        {status.formattedDate}
        <br />
        <Post status={status} featurePath={featurePath} />
      </Item>
    );
  };
  const userComponentFactory = (user: User, featurePath: string) => {
    return (
      <Item user={user} featurePath={featurePath} />
    );
  };

  return (
    <Routes>
      <Route element={<MainLayout />}>
        <Route index element={<Navigate to={`/feed/${currentUser!.alias}`} />} />
        <Route path="feed/:displayedUser" element={
          <ItemScroller
            key={`feed-${displayedUser!.alias}`}
            featurePath="/feed"
            presenterFactory={(observer: PagedItemObserver<Status>) => new FeedPresenter(observer)}
            itemComponentFactory={statusComponentFactory}
          />
        } />
        <Route path="story/:displayedUser" element={
          <ItemScroller
            key={`story-${displayedUser!.alias}`}
            featurePath="/story"
            presenterFactory={(observer: PagedItemObserver<Status>) => new StoryPresenter(observer)}
            itemComponentFactory={statusComponentFactory}
          />
        } />
        <Route path="followees/:displayedUser" element={
          <ItemScroller
            key={`followees-${displayedUser!.alias}`}
            featurePath="/followees"
            presenterFactory={(observer: PagedItemObserver<User>) => new FolloweePresenter(observer)}
            itemComponentFactory={userComponentFactory}
          />
        } />
        <Route path="followers/:displayedUser" element={
          <ItemScroller
            key={`followers-${displayedUser!.alias}`}
            featurePath="/followers"
            presenterFactory={(observer: PagedItemObserver<User>) => new FollowerPresenter(observer)}
            itemComponentFactory={userComponentFactory}
          />
        } />
        <Route path="logout" element={<Navigate to="/login" />} />
        <Route path="*" element={<Navigate to={`/feed/${currentUser!.alias}`} />} />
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
