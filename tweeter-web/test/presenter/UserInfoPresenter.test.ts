// AI-assisted: see AI-ATTRIBUTION.md
import { AuthToken, User } from "tweeter-shared";
import { anything, instance, mock, verify, when } from "@typestrong/ts-mockito";
import { FollowService } from "../../src/model.service/FollowService";
import { UserInfoObserver, UserInfoPresenter } from "../../src/presenter/UserInfoPresenter";

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: Error) => void;
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, resolve, reject };
}

function profileRequests() {
  return { followers: deferred<number>(), followees: deferred<number>(), status: deferred<boolean>() };
}
type ProfileRequests = ReturnType<typeof profileRequests>;

describe("UserInfoPresenter response association", () => {
  const token = new AuthToken("dummy", 123);
  const current = new User("Allen", "Anderson", "@allen", "image");
  const amy = new User("Amy", "Ames", "@amy", "image");
  const bob = new User("Bob", "Bobson", "@bob", "image");
  let service: FollowService;
  let observer: UserInfoObserver;
  let presenter: UserInfoPresenter;
  let view: { followers: number; followees: number; status: boolean; loading: boolean };
  let errors: string[];

  beforeEach(() => {
    view = { followers: -1, followees: -1, status: false, loading: false };
    errors = [];
    service = mock<FollowService>();
    observer = mock<UserInfoObserver>();
    when(observer.setFollowerCount(anything())).thenCall(value => { view.followers = value; });
    when(observer.setFolloweeCount(anything())).thenCall(value => { view.followees = value; });
    when(observer.setIsFollower(anything())).thenCall(value => { view.status = value; });
    when(observer.setLoading(anything())).thenCall(value => { view.loading = value; });
    when(observer.displayErrorMessage(anything())).thenCall(message => { errors.push(message); });
    when(observer.displayInfoMessage(anything(), 0)).thenReturn("action-message");
    presenter = new UserInfoPresenter(instance(observer), instance(service));
  });

  function select(user: User) {
    const pending = profileRequests();
    when(service.getFollowerCount(token, user)).thenReturn(pending.followers.promise);
    when(service.getFolloweeCount(token, user)).thenReturn(pending.followees.promise);
    when(service.getIsFollowerStatus(token, current, user)).thenReturn(pending.status.promise);
    presenter.handleDisplayedUserChange(token, current, user);
    return pending;
  }

  async function finish(pending: ProfileRequests, followers: number, followees: number, status: boolean) {
    pending.followers.resolve(followers);
    pending.followees.resolve(followees);
    pending.status.resolve(status);
    await Promise.all([pending.followers.promise, pending.followees.promise, pending.status.promise]);
  }

  it("keeps Bob's 8/9 counts and true status when Amy's 1/2 and false responses arrive later", async () => {
    const amyRequests = select(amy);
    const bobRequests = select(bob);
    await finish(bobRequests, 8, 9, true);
    expect(view).toEqual({ followers: 8, followees: 9, status: true, loading: false });
    await finish(amyRequests, 1, 2, false);
    expect(view).toEqual({ followers: 8, followees: 9, status: true, loading: false });
    for (const user of [amy, bob]) {
      verify(service.getFollowerCount(token, user)).once();
      verify(service.getFolloweeCount(token, user)).once();
      verify(service.getIsFollowerStatus(token, current, user)).once();
    }
  });

  it("ignores an earlier visit even after navigating Amy → Bob → Amy", async () => {
    const oldAmy = select(amy);
    const oldBob = select(bob);
    const currentAmy = select(amy);
    await finish(currentAmy, 8, 9, true);
    await finish(oldAmy, 1, 2, false);
    await finish(oldBob, 3, 4, false);
    expect(view).toEqual({ followers: 8, followees: 9, status: true, loading: false });
  });

  it.each(["follow", "unfollow"] as const)("ignores %s results after navigating to Bob and cleans up the old message", async (operation) => {
    await finish(select(amy), 4, 5, operation === "unfollow");
    const action = deferred<[number, number]>();
    when(service[operation](token, amy)).thenReturn(action.promise);
    const completion = operation === "follow" ? presenter.followDisplayedUser(amy, token) : presenter.unfollowDisplayedUser(amy, token);
    expect(view.loading).toBe(true);
    await finish(select(bob), 8, 9, true);
    expect(view.loading).toBe(false);
    action.resolve([1, 2]);
    await completion;
    expect(view).toEqual({ followers: 8, followees: 9, status: true, loading: false });
    verify(service[operation](token, amy)).once();
    verify(observer.deleteMessage("action-message")).once();
  });

  it.each(["follow", "unfollow"] as const)("does not let old %s cleanup clear a new profile's in-flight loading state", async (operation) => {
    await finish(select(amy), 4, 5, false);
    const oldAction = deferred<[number, number]>();
    const newAction = deferred<[number, number]>();
    when(service[operation](token, amy)).thenReturn(oldAction.promise);
    when(service[operation](token, bob)).thenReturn(newAction.promise);
    const perform = (user: User) => operation === "follow" ? presenter.followDisplayedUser(user, token) : presenter.unfollowDisplayedUser(user, token);
    const oldCompletion = perform(amy);
    await finish(select(bob), 8, 9, true);
    const newCompletion = perform(bob);
    oldAction.resolve([1, 2]);
    await oldCompletion;
    expect(view).toEqual({ followers: 8, followees: 9, status: true, loading: true });
    newAction.resolve([6, 7]);
    await newCompletion;
    expect(view).toEqual({ followers: 6, followees: 7, status: operation === "follow", loading: false });
  });

  it.each(["follow", "unfollow"] as const)("retains successful current-profile %s updates and loading/message behavior", async (operation) => {
    await finish(select(amy), 4, 5, operation === "unfollow");
    when(service[operation](token, amy)).thenResolve([6, 7]);
    if (operation === "follow") await presenter.followDisplayedUser(amy, token);
    else await presenter.unfollowDisplayedUser(amy, token);
    expect(view).toEqual({ followers: 6, followees: 7, status: operation === "follow", loading: false });
    verify(observer.displayInfoMessage(`${operation === "follow" ? "Following" : "Unfollowing"} Amy Ames...`, 0)).once();
    verify(observer.deleteMessage("action-message")).once();
    expect(errors).toEqual([]);
  });

  it.each(["follow", "unfollow"] as const)("reports current-profile %s failures and releases loading without changing profile data", async (operation) => {
    await finish(select(amy), 4, 5, false);
    when(service[operation](token, amy)).thenReject(new Error("offline"));
    if (operation === "follow") await presenter.followDisplayedUser(amy, token);
    else await presenter.unfollowDisplayedUser(amy, token);
    expect(view).toEqual({ followers: 4, followees: 5, status: false, loading: false });
    expect(errors).toEqual([`Failed to do ${operation} user because of exception: Error: offline`]);
    verify(observer.deleteMessage("action-message")).once();
  });

  it.each(["follow", "unfollow"] as const)("ignores an obsolete %s failure while still removing its message", async (operation) => {
    await finish(select(amy), 4, 5, false);
    const action = deferred<[number, number]>();
    when(service[operation](token, amy)).thenReturn(action.promise);
    const completion = operation === "follow" ? presenter.followDisplayedUser(amy, token) : presenter.unfollowDisplayedUser(amy, token);
    await finish(select(bob), 8, 9, true);
    action.reject(new Error("old failure"));
    await completion;
    expect(errors).toEqual([]);
    expect(view).toEqual({ followers: 8, followees: 9, status: true, loading: false });
    verify(observer.deleteMessage("action-message")).once();
  });

  it("ignores errors from all three obsolete profile requests", async () => {
    const oldRequests = select(amy);
    await finish(select(bob), 8, 9, true);
    for (const request of Object.values(oldRequests)) request.reject(new Error("old failure"));
    await Promise.allSettled(Object.values(oldRequests).map(request => request.promise));
    expect(errors).toEqual([]);
    expect(view).toEqual({ followers: 8, followees: 9, status: true, loading: false });
  });

  it.each([
    ["followers", "get followers count"], ["followees", "get followees count"], ["status", "determine follower status"],
  ] as const)("still reports a current %s request failure", async (field, description) => {
    const pending = select(amy);
    pending[field].reject(new Error("offline"));
    if (field !== "followers") pending.followers.resolve(8);
    if (field !== "followees") pending.followees.resolve(9);
    if (field !== "status") pending.status.resolve(true);
    await Promise.allSettled(Object.values(pending).map(request => request.promise));
    expect(errors).toEqual([`Failed to do ${description} because of exception: Error: offline`]);
  });

  it("keeps the logged-in user's status false when a previous profile's status arrives late", async () => {
    const oldRequests = select(amy);
    const ownCounts = select(current);
    ownCounts.followers.resolve(8);
    ownCounts.followees.resolve(9);
    await Promise.all([ownCounts.followers.promise, ownCounts.followees.promise]);
    await finish(oldRequests, 1, 2, true);
    expect(view).toEqual({ followers: 8, followees: 9, status: false, loading: false });
    verify(service.getIsFollowerStatus(token, current, current)).never();
  });

  it("invalidates pending profile requests when the effect is cleaned up", async () => {
    const pending = select(amy);
    presenter.invalidateDisplayedUserRequests();
    await finish(pending, 1, 2, true);
    expect(view).toEqual({ followers: -1, followees: -1, status: false, loading: false });
    verify(observer.setFollowerCount(anything())).never();
    verify(observer.setFolloweeCount(anything())).never();
    verify(observer.setIsFollower(anything())).never();
  });
});
