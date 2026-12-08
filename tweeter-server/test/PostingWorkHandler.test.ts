// AI-assisted: see AI-ATTRIBUTION.md
import { anything, capture, deepEqual, instance, mock, verify, when } from "@typestrong/ts-mockito";
import { PostingWorkHandler, PostingWorkProcessor } from "../src/handler/PostingWorkHandler";
import { InvalidPostWorkReferenceError, PostWorkReference } from "../src/queue/PostWorkReference";

const fields = { authorAlias: "@author", requestId: "posting-request-0001" };
const validBody = JSON.stringify(fields);
const invalid = [null, [], true, 1, "reference", {}, { ...fields, requestId: "short" },
  { ...fields, requestId: "!".repeat(16) }, { ...fields, requestId: "x".repeat(101) },
  { ...fields, requestId: 123 }, { ...fields, authorAlias: null }, { ...fields, authorAlias: " " },
  { ...fields, authorAlias: "é".repeat(51) }, { ...fields, token: "must-not-travel" },
  { ...fields, status: { post: "untrusted" } }, { ...fields, recipients: ["@forged"] }];

describe("posting work boundary", () => {
  let processor: PostingWorkProcessor, handler: PostingWorkHandler;
  beforeEach(() => {
    processor = mock<PostingWorkProcessor>(); handler = new PostingWorkHandler(instance(processor));
  });

  it("roundtrips only the validated immutable reference", async () => {
    const reference = PostWorkReference.from(fields);
    expect(Object.isFrozen(reference)).toBe(true);
    expect(JSON.stringify(reference)).toBe(validBody);
    await expect(handler.handle([{ messageId: "one", body: JSON.stringify(reference) }])).resolves.toEqual([]);
    expect(capture(processor.deliver).last()[0]).toEqual(reference);
  });

  it.each(invalid.map(value => [JSON.stringify(value)]))("retains invalid reference failure for %s", async body => {
    const failures = await handler.handle([{ messageId: "invalid", body }]);
    expect(failures).toHaveLength(1);
    expect(failures[0]).toMatchObject({ messageId: "invalid", error: expect.any(InvalidPostWorkReferenceError) });
    verify(processor.deliver(anything())).never();
  });

  it("retains malformed JSON and service errors while awaiting every remaining record", async () => {
    const error = new Error("storage unavailable");
    const second = { ...fields, requestId: "posting-request-0002" };
    when(processor.deliver(deepEqual(PostWorkReference.from(second)))).thenReject(error);
    const failures = await handler.handle([
      { messageId: "bad-json", body: "{" },
      { messageId: "ok-before", body: validBody },
      { messageId: "failed", body: JSON.stringify(second) },
      { messageId: "ok-after", body: validBody }
    ]);
    expect(failures).toEqual([{ messageId: "bad-json", error: expect.any(SyntaxError) }, { messageId: "failed", error }]);
    verify(processor.deliver(deepEqual(PostWorkReference.from(fields)))).twice();
    verify(processor.deliver(deepEqual(PostWorkReference.from(second)))).once();
  });

  it("does not collapse duplicate references belonging to separate transport records", async () => {
    const error = new Error("retry");
    when(processor.deliver(anything())).thenReject(error).thenResolve();
    expect(await handler.handle([{ messageId: "first", body: validBody }, { messageId: "second", body: validBody }]))
      .toEqual([{ messageId: "first", error }]);
    verify(processor.deliver(anything())).twice();
  });

  it("returns no failures for an empty batch", async () => {
    expect(await handler.handle([])).toEqual([]);
    verify(processor.deliver(anything())).never();
  });

  it("preserves exact legacy aliases and accepts the existing byte and request-ID limits", () => {
    const legacy = { authorAlias: "é".repeat(50), requestId: "x".repeat(100) };
    expect(JSON.parse(JSON.stringify(PostWorkReference.from(legacy)))).toEqual(legacy);
    expect(PostWorkReference.from({ ...fields, authorAlias: "legacy alias" }).authorAlias).toBe("legacy alias");
  });
});
