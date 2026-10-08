import { NavigateFunction } from "react-router-dom";
import { FollowService } from "../model.service/FollowService";
import { AuthToken, User } from "tweeter-shared";

export interface UserInfoObserver {
  setDisplayedUser: (user: User) => void;
  navigate: NavigateFunction;
  displayErrorMessage: (message: string, bootstrapClasses?: string | undefined) => string;
  displayInfoMessage: (message: string, duration: number, bootstrapClasses?: string | undefined) => string;
  deleteMessage: (messageId: string) => void;
}

export class UserInfoPresenter {
  private observer: UserInfoObserver;
  private followService: FollowService;

  private _followerCount: number = -1;
  private _followeeCount: number = -1;
  private _isFollower: boolean = false;
  private _isLoading: boolean = false;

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
      this.isLoading = true;
      followingUserMessage = this.observer.displayInfoMessage(
        `Following ${displayedUser!.name}...`,
        0,
      );

      const [followerCount, followeeCount] = await this.followService.follow(
        authToken,
        displayedUser,
      );

      this.isFollower = true;
      this.followerCount = followerCount;
      this.followeeCount = followeeCount;
    } catch (error) {
      this.observer.displayErrorMessage(
        `Failed to follow user because of exception: ${error}`,
      );
    } finally {
      this.observer.deleteMessage(followingUserMessage);
      this.isLoading = false;
    }
  }
  public async unfollowDisplayedUser(
    displayedUser: User,
    authToken: AuthToken,
  ) {
    var unfollowingUserMessage = "";

    try {
      this.isLoading = true;
      unfollowingUserMessage = this.observer.displayInfoMessage(
        `Unfollowing ${displayedUser!.name}...`,
        0,
      );

      const [followerCount, followeeCount] = await this.followService.unfollow(
        authToken,
        displayedUser,
      );

      this.isFollower = false;
      this.followerCount = followerCount;
      this.followeeCount = followeeCount;
    } catch (error) {
      this.observer.displayErrorMessage(
        `Failed to unfollow user because of exception: ${error}`,
      );
    } finally {
      this.observer.deleteMessage(unfollowingUserMessage);
      this.isLoading = false;
    }
  }

  private async setIsFollowerStatus(
    authToken: AuthToken,
    currentUser: User,
    displayedUser: User,
  ) {
    try {
      if (currentUser === displayedUser) {
        this.isFollower = false;
      } else {
        this.isFollower = await this.followService.getIsFollowerStatus(authToken!, currentUser!, displayedUser!);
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
      this.followeeCount = await this.followService.getFolloweeCount(authToken, displayedUser);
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
      this.followerCount = await this.followService.getFollowerCount(authToken, displayedUser);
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

  public get followerCount(): number {
    return this._followerCount;
  }
  private set followerCount(value: number) {
    this._followerCount = value;
  }
  public get followeeCount(): number {
    return this._followeeCount;
  }
  private set followeeCount(value: number) {
    this._followeeCount = value;
  }
  public get isFollower(): boolean {
    return this._isFollower;
  }
  private set isFollower(value: boolean) {
    this._isFollower = value;
  }
  public get isLoading(): boolean {
    return this._isLoading;
  }
  private set isLoading(value: boolean) {
    this._isLoading = value;
  }


}
