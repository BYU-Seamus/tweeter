import { FollowService } from "../model.service/FollowService";
import { AuthToken, User } from "tweeter-shared";
import { MessageObserver, Presenter } from "./Presenter";

export interface UserInfoObserver extends MessageObserver {
  setLoading: (loading: boolean) => void;
  setIsFollower: (isFollower: boolean) => void;
  setFolloweeCount: (followeeCount: number) => void;
  setFollowerCount: (followerCount: number) => void;
  setDisplayedUser: (user: User) => void;
  navigate: (path: string) => void;
}

export class UserInfoPresenter extends Presenter<UserInfoObserver> {
  private followService: FollowService;

  public constructor(
    observer: UserInfoObserver
  ) {
    super(observer);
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

    await this.doFailureReportingOperation(async () => {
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
    }, "follow user", () => {
      this.observer.deleteMessage(followingUserMessage);
      this.observer.setLoading(false);
    });
  }

  public async unfollowDisplayedUser(
    displayedUser: User,
    authToken: AuthToken,
  ) {
    var unfollowingUserMessage = "";

    await this.doFailureReportingOperation(async () => {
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
    }, "unfollow user", () => {
      this.observer.deleteMessage(unfollowingUserMessage);
      this.observer.setLoading(false);
    });
  }

  private async setIsFollowerStatus(
    authToken: AuthToken,
    currentUser: User,
    displayedUser: User,
  ) {
    await this.doFailureReportingOperation(async () => {
      if (currentUser === displayedUser) {
        this.observer.setIsFollower(false);
      } else {
        this.observer.setIsFollower(
          await this.followService.getIsFollowerStatus(authToken!, currentUser!, displayedUser!)
        );
      }
    }, "determine follower status");
  }


  private async setNumbFollowees(
    authToken: AuthToken,
    displayedUser: User,
  ) {
    await this.doFailureReportingOperation(async () => {
      this.observer.setFolloweeCount(
        await this.followService.getFolloweeCount(authToken, displayedUser)
      );
    }, "get followees count");
  }

  private async setNumbFollowers(
    authToken: AuthToken,
    displayedUser: User,
  ) {
    await this.doFailureReportingOperation(async () => {
      this.observer.setFollowerCount(
        await this.followService.getFollowerCount(authToken, displayedUser)
      );
    }, "get followers count");
  }

  private getBaseUrl(pathname: string): string {
    const segments = pathname.split("/@");
    return segments.length > 1 ? segments[0] : "/";
  }

}
