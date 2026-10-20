import { FollowService } from "../model.service/FollowService";
import { AuthToken, User } from "tweeter-shared";
import { MessageObserver, NavigationObserver, Presenter } from "./Presenter";

export interface UserInfoObserver extends MessageObserver, NavigationObserver {
  setLoading: (loading: boolean) => void;
  setIsFollower: (isFollower: boolean) => void;
  setFolloweeCount: (followeeCount: number) => void;
  setFollowerCount: (followerCount: number) => void;
  setDisplayedUser: (user: User) => void;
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

  public async doFollowOperation(
    operation: () => Promise<[followerCount: number, followeeCount: number]>,
    userName: string,
    follow: boolean,
  ) {
    var userMessage = "";

    await this.doFailureReportingOperation(async () => {
      this.observer.setLoading(true);
      userMessage = this.observer.displayInfoMessage(
        `${follow ? "Following" : "Unfollowing"} ${userName}...`,
        0,
      );

      const [followerCount, followeeCount] = await operation();

      this.observer.setIsFollower(follow);
      this.observer.setFollowerCount(followerCount);
      this.observer.setFolloweeCount(followeeCount);
    }, `${follow ? "follow" : "unfollow"} user`, () => {
      this.observer.deleteMessage(userMessage);
      this.observer.setLoading(false);
    });
  }

  public async followDisplayedUser(
    displayedUser: User,
    authToken: AuthToken,
  ) {
    await this.doFollowOperation(async () => {
      return await this.followService.follow(
        authToken,
        displayedUser
      );
    }, displayedUser.name, true);
  }

  public async unfollowDisplayedUser(
    displayedUser: User,
    authToken: AuthToken,
  ) {
    await this.doFollowOperation(async () => {
      return await this.followService.follow(
        authToken,
        displayedUser
      );
    }, displayedUser.name, false);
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
