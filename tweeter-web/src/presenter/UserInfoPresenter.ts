// AI-assisted: see AI-ATTRIBUTION.md
import { FollowService } from "../model.service/FollowService";
import { AuthToken, User } from "tweeter-shared";
import { MessageObserver, NavigationObserver } from "./Presenter";
import { LoadingObserver, LoadingPresenter } from "./LoadingPresenter";

export interface UserInfoObserver extends MessageObserver, NavigationObserver, LoadingObserver {
  setIsFollower: (isFollower: boolean) => void;
  setFolloweeCount: (followeeCount: number) => void;
  setFollowerCount: (followerCount: number) => void;
  setDisplayedUser: (user: User) => void;
}

export class UserInfoPresenter extends LoadingPresenter<UserInfoObserver> {
  private profileGeneration = 0;

  public constructor(
    observer: UserInfoObserver,
    private readonly followService = new FollowService(),
  ) {
    super(observer);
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
    const generation = ++this.profileGeneration;
    // A pending action on the previous profile must not keep this profile busy.
    this.observer.setLoading(false);
    if (currentUser === displayedUser) {
      this.observer.setIsFollower(false);
    } else {
      void this.updateProfile(generation,
        () => this.followService.getIsFollowerStatus(authToken, currentUser, displayedUser),
        value => this.observer.setIsFollower(value), "determine follower status");
    }
    void this.updateProfile(generation,
      () => this.followService.getFolloweeCount(authToken, displayedUser),
      value => this.observer.setFolloweeCount(value), "get followees count");
    void this.updateProfile(generation,
      () => this.followService.getFollowerCount(authToken, displayedUser),
      value => this.observer.setFollowerCount(value), "get followers count");
  }

  public invalidateDisplayedUserRequests() {
    ++this.profileGeneration;
  }

  public async doFollowOperation(
    operation: () => Promise<[followerCount: number, followeeCount: number]>,
    userName: string,
    follow: boolean,
  ) {
    const generation = this.profileGeneration;
    let userMessage = "";

    await this.updateProfile(generation, async () => {
      this.observer.setLoading(true);
      userMessage = this.observer.displayInfoMessage(
        `${follow ? "Following" : "Unfollowing"} ${userName}...`,
        0,
      );
      return operation();
    }, ([followerCount, followeeCount]) => {
      this.observer.setIsFollower(follow);
      this.observer.setFollowerCount(followerCount);
      this.observer.setFolloweeCount(followeeCount);
    }, `${follow ? "follow" : "unfollow"} user`, () => {
      this.observer.deleteMessage(userMessage);
      if (generation === this.profileGeneration) this.observer.setLoading(false);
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
      return await this.followService.unfollow(
        authToken,
        displayedUser
      );
    }, displayedUser.name, false);
  }

  private async updateProfile<T>(
    generation: number,
    request: () => Promise<T>,
    update: (value: T) => void,
    description: string,
    cleanup: () => void = () => {},
  ) {
    await this.doFailureReportingOperation(async () => {
      let result: T;
      try {
        result = await request();
      } catch (error) {
        // Obsolete requests must not report errors against a different profile.
        if (generation === this.profileGeneration) throw error;
        return;
      }
      if (generation === this.profileGeneration) update(result);
    }, description, cleanup);
  }

  private getBaseUrl(pathname: string): string {
    const segments = pathname.split("/@");
    return segments.length > 1 ? segments[0] : "/";
  }

}
