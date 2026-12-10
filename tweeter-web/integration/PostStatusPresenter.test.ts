// AI-assisted: see AI-ATTRIBUTION.md
import { randomUUID } from "node:crypto";
import { anything, instance, mock, verify, when } from "@typestrong/ts-mockito";
import { Dto, Status, User } from "tweeter-shared";
import { PostStatusObserver, PostStatusPresenter } from "../src/presenter/PostStatusPresenter";
import { StatusService } from "../src/model.service/StatusService";
import { Account, auth, eventually, facade, password, register, timeline } from "./LiveFixture";

let account: Account | undefined;
afterAll(async () => { if (account) await facade.logout(auth(account)); });

it("logs in, posts through the real presenter, notifies the view and persists every story detail", async () => {
  const registered = await register("presenter");
  await facade.logout(auth(registered));
  const [user, token] = await facade.login({ alias: registered.user.alias, password });
  account = { user, token };
  const observer = mock<PostStatusObserver>();
  when(observer.displayInfoMessage("Posting status...", 0)).thenReturn("posting-message");
  // Only the view is mocked. Presenter -> service -> facade -> HTTP -> deployed storage is real.
  const presenter = new PostStatusPresenter(instance(observer), new StatusService(facade));
  const text = `Presenter ${randomUUID()}\n@${user.alias.replace(/^@/, "")} https://byu.edu`;
  const started = Date.now();
  await presenter.submitPost(text, user, token);
  const acknowledged = Date.now();
  verify(observer.displayInfoMessage("Successfully Posted!", 2000)).once();
  verify(observer.displayErrorMessage(anything())).never();
  verify(observer.deleteMessage("posting-message")).once();
  verify(observer.setPost("")).once();
  verify(observer.setLoading(true)).once();
  verify(observer.setLoading(false)).once();
  const story = await eventually(() => timeline(account!, "story"), items => items.some(item => item.post === text));
  expect(story).toHaveLength(1);
  const saved = story[0];
  expect(saved).toBeInstanceOf(Status);
  expect(saved.user).toBeInstanceOf(User);
  expect(saved.post).toBe(text);
  expect(Dto.user(saved.user)).toEqual(Dto.user(user));
  expect(saved.id).toMatch(/^\d{16}#[A-Za-z0-9_-]+$/);
  // Allow wall-clock skew between the client and Lambda; do not treat this as latency evidence.
  expect(saved.timestamp).toBeGreaterThanOrEqual(started - 60_000);
  expect(saved.timestamp).toBeLessThanOrEqual(acknowledged + 60_000);
  expect(Number(saved.id!.split("#")[0])).toBe(saved.timestamp);
  const [again] = await facade.loadMoreStoryItems({ ...auth(account), userAlias: user.alias, pageSize: 5, lastItem: null });
  expect(again.map(item => Dto.status(item))).toEqual(story.map(item => Dto.status(item)));
});
