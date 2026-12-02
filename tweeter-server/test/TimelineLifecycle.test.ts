// AI-assisted: see AI-ATTRIBUTION.md
import { AuthToken, Dto, Status, User } from "tweeter-shared";
import { anything, instance, mock, when } from "@typestrong/ts-mockito";
import { DAOFactory } from "../src/dao/DAOFactory";
import { UserDAO } from "../src/dao/UserDAO";
import { FollowDAO } from "../src/dao/FollowDAO";
import { StoryDAO } from "../src/dao/StoryDAO";
import { FeedDAO } from "../src/dao/FeedDAO";
import { PostingRecord, StoredStatus, UserRecord, FollowRecord } from "../src/dao/Records";
import { AuthorizationService } from "../src/service/AuthorizationService";
import { StatusService } from "../src/service/StatusService";
import { FollowService } from "../src/service/FollowService";

it("delivers future posts after follow, keeps delivered posts after unfollow, and never builds feeds from stories", async () => {
  // Stateful DAO collaborators exercise orchestration and business rules only;
  // actual transaction/index semantics require the final deployed verification.
  const factory = mock<DAOFactory>(), users = mock<UserDAO>(), follows = mock<FollowDAO>();
  const stories = mock<StoryDAO>(), feeds = mock<FeedDAO>(), authorization = mock<AuthorizationService>();
  when(factory.users()).thenReturn(instance(users)); when(factory.follows()).thenReturn(instance(follows));
  when(factory.stories()).thenReturn(instance(stories)); when(factory.feeds()).thenReturn(instance(feeds));
  const writer = new User("Writer", "User", "@writer", "photo"), reader = new User("Reader", "User", "@reader", "photo");
  const writerToken = new AuthToken("writer-token", 0), readerToken = new AuthToken("reader-token", 0);
  when(authorization.authorize(writerToken)).thenResolve(writer.alias); when(authorization.authorize(readerToken)).thenResolve(reader.alias);
  const accounts = new Map<string, UserRecord>([writer, reader].map(user => [user.alias, { profile: Dto.user(user), passwordHash: "secret", followerCount: 0, followeeCount: 0, relationshipVersion: 0 }]));
  const relationships = new Map<string, FollowRecord>(), jobs = new Map<string, PostingRecord>();
  const storyRows: StoredStatus[] = [], feedRows = new Map<string, StoredStatus>();
  when(users.get(anything())).thenCall(async alias => accounts.get(alias) ?? null);
  when(follows.follow(anything())).thenCall(async edge => {
    relationships.set(edge.followerAlias, edge);
    accounts.get(edge.followerAlias)!.followeeCount++;
    accounts.get(edge.followeeAlias)!.followerCount++;
    accounts.get(edge.followeeAlias)!.relationshipVersion!++;
  });
  when(follows.unfollow(anything(), anything())).thenCall(async (actor, target) => {
    relationships.delete(actor); accounts.get(actor)!.followeeCount--; accounts.get(target)!.followerCount--; accounts.get(target)!.relationshipVersion!++;
  });
  when(follows.followers(anything(), anything())).thenCall(async () => ({ items: [...relationships.values()], cursor: null }));
  when(follows.get(anything(), anything())).thenCall(async alias => relationships.get(alias) ?? null);
  when(stories.getPost(anything(), anything())).thenCall(async (_author, id) => jobs.get(id) ?? null);
  when(stories.beginPost(anything(), anything(), anything())).thenCall(async (job, version, count) => {
    expect(version).toBe(accounts.get(writer.alias)!.relationshipVersion);
    expect(count).toBe(job.recipients.length);
    jobs.set(job.requestId, job); storyRows.push(job.status);
  });
  when(feeds.deliver(anything(), anything())).thenCall(async (recipients, status) => {
    for (const alias of recipients) feedRows.set(`${alias}:${status.id}`, status);
  });
  when(stories.advancePost(anything(), anything(), anything(), anything())).thenCall(async (_author, id, _expected, next) => { jobs.get(id)!.delivered = next; return next; });
  when(feeds.page(reader.alias, anything())).thenCall(async () => ({ items: [...feedRows.values()], cursor: null }));
  let identity = 0;
  const statuses = new StatusService(instance(factory), instance(authorization), () => 1000, () => `unique-${++identity}`);
  const followService = new FollowService(instance(factory), instance(authorization), () => 1000);
  const post = async (text: string, id: string) => statuses.postStatus(writerToken, new Status(text, writer, 999), id);
  await post("Before follow", "before-follow-0001");
  await followService.follow(readerToken, writer);
  expect(await statuses.loadMoreFeedItems(readerToken, reader.alias, 10, null)).toEqual([[], false]);
  await post("While following", "while-following-0002");
  await followService.unfollow(readerToken, writer);
  await post("After unfollow", "after-unfollow-0003");
  const [feed] = await statuses.loadMoreFeedItems(readerToken, reader.alias, 10, null);
  expect(feed.map(status => status.post)).toEqual(["While following"]);
  expect(storyRows.map(status => status.post)).toEqual(["Before follow", "While following", "After unfollow"]);
});
