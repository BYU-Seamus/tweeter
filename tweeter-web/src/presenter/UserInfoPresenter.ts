import { NavigateFunction } from "react-router-dom";
import { FollowService } from "../model.service/FollowService";
import { AuthToken, User } from "tweeter-shared";

export interface UserInfoObserver {
  setLoading: (loading: boolean) => void;
  setIsFollower: (isFollower: boolean) => void;
  setFolloweeCount: (followeeCount: number) => void;
  setFollowerCount: (followerCount: number) => void;
  setDisplayedUser: (user: User) => void;
  navigate: NavigateFunction;
  displayErrorMessage: (message: string, bootstrapClasses?: string | undefined) => string;
  displayInfoMessage: (message: string, duration: number, bootstrapClasses?: string | undefined) => string;
  deleteMessage: (messageId: string) => void;
}

export class UserInfoPresenter {
  private observer: UserInfoObserver;
  private followService: FollowService;

  public constructor(
    observer: UserInfoObserver
  ) {
    this.observer = observer;
    this.followService = new FollowService();
  }

  public switchToLoggedInUser(
    currentUser: User,
    pathname: string
  ) {
    this.observer.setDisplayedUser(currentUser);
    this.observer.navigate(`${this.getBaseUrl(pathname)}/${currentUser.alias}`);
  }

  public handleDisplayedUserChange(
    authToken: AuthToken,
    currentUser: User,
    displayedUser: User,
  ) {
    this.setIsFollowerStatus(authToken, currentUser, displayedUser);
    this.setNumbFollowees(authToken, displayedUser);
    this.setNumbFollowers(authToken, displayedUser);
  }

  public async followDisplayedUser(
    displayedUser: User,
    authToken: AuthToken,
  ) {
    var followingUserMessage = "";

    try {
      this.observer.setLoading(true);
      followingUserMessage = this.observer.displayInfoMessage(
        `Following ${displayedUser!.name}...`,
        0,
      );

      const [followerCount, followeeCount] = await this.followService.follow(
        authToken,
        displayedUser,
      );

      this.observer.setIsFollower(true);
      this.observer.setFollowerCount(followerCount);
      this.observer.setFolloweeCount(followeeCount);
    } catch (error) {
      this.observer.displayErrorMessage(
        `Failed to follow user because of exception: ${error}`,
      );
    } finally {
      this.observer.deleteMessage(followingUserMessage);
      this.observer.setLoading(false);
    }
  }
  public async unfollowDisplayedUser(
    displayedUser: User,
    authToken: AuthToken,
  ) {
    var unfollowingUserMessage = "";

    try {
      this.observer.setLoading(true);
      unfollowingUserMessage = this.observer.displayInfoMessage(
        `Unfollowing ${displayedUser!.name}...`,
        0,
      );

      const [followerCount, followeeCount] = await this.followService.unfollow(
        authToken,
        displayedUser,
      );

      this.observer.setIsFollower(false);
      this.observer.setFollowerCount(followerCount);
      this.observer.setFolloweeCount(followeeCount);
    } catch (error) {
      this.observer.displayErrorMessage(
        `Failed to unfollow user because of exception: ${error}`,
      );
    } finally {
      this.observer.deleteMessage(unfollowingUserMessage);
      this.observer.setLoading(false);
    }
  }

  private async setIsFollowerStatus(
    authToken: AuthToken,
    currentUser: User,
    displayedUser: User,
  ) {
    try {
      if (currentUser === displayedUser) {
        this.observer.setIsFollower(false);
      } else {
        this.observer.setIsFollower(
          await this.followService.getIsFollowerStatus(authToken!, currentUser!, displayedUser!)
        );
      }
    } catch (error) {
      this.observer.displayErrorMessage(
        `Failed to determine follower status because of exception: ${error}`,
      );
    }
  }


  private async setNumbFollowees(
    authToken: AuthToken,
    displayedUser: User,
  ) {
    try {
      this.observer.setFolloweeCount(
        await this.followService.getFolloweeCount(authToken, displayedUser)
      );
    } catch (error) {
      this.observer.displayErrorMessage(
        `Failed to get followees count because of exception: ${error}`,
      );
    }
  }

  private async setNumbFollowers(
    authToken: AuthToken,
    displayedUser: User,
  ) {
    try {
      this.observer.setFollowerCount(
        await this.followService.getFollowerCount(authToken, displayedUser)
      );
    } catch (error) {
      this.observer.displayErrorMessage(
        `Failed to get followers count because of exception: ${error}`,
      );
    }
  }

  private getBaseUrl(pathname: string): string {
    const segments = pathname.split("/@");
    return segments.length > 1 ? segments[0] : "/";
  }

}
