// AI-assisted: see AI-ATTRIBUTION.md
import { S3Client, PutObjectCommand, DeleteObjectCommand } from "@aws-sdk/client-s3";
import { DynamoDBDocumentClient } from "@aws-sdk/lib-dynamodb";
import { anything, capture, instance, mock, reset, verify, when } from "@typestrong/ts-mockito";
import { MAX_PROFILE_IMAGE_BYTES, S3ProfileImageDAO } from "../../src/dao/aws/S3ProfileImageDAO";
import { ProfileImage } from "../../src/dao/Records";
import { AwsDAOFactory, storageConfig } from "../../src/dao/aws/AwsDAOFactory";

const png = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
describe("profile images and factory composition", () => {
  const s3 = mock(S3Client);
  const document = mock(DynamoDBDocumentClient);
  const images = new S3ProfileImageDAO(instance(s3), "profiles", "us-east-1");
  beforeEach(() => { reset(s3); reset(document); });

  it.each([
    ["image/png", png, "png"],
    ["image/jpeg", Buffer.from([255, 216, 255, 0]), "jpg"],
    ["image/gif", Buffer.from("GIF89a"), "gif"],
    ["image/webp", Buffer.from("RIFF0000WEBP"), "webp"]
  ] as const)("uploads %s with a generated key and correct content type", async (contentType, bytes, extension) => {
    when(s3.send(anything())).thenResolve({ $metadata: {} });
    const result = await images.put({ bytes, contentType });
    expect(result.key).toMatch(new RegExp(`^image/[a-f0-9-]{36}\\.${extension}$`));
    expect(result.url).toBe(`https://profiles.s3.us-east-1.amazonaws.com/${result.key}`);
    const input = (capture(s3.send).last()[0] as PutObjectCommand).input;
    expect(input.ContentType).toBe(contentType);
    expect(input.Body).toEqual(bytes);
    expect(input.ACL).toBeUndefined();
    await images.delete(result.key);
    expect((capture(s3.send).last()[0] as DeleteObjectCommand).input).toEqual({ Bucket: "profiles", Key: result.key });
  });

  it("generates different keys for separate uploads", async () => {
    when(s3.send(anything())).thenResolve({ $metadata: {} });
    const first = await images.put({ bytes: png, contentType: "image/png" });
    const second = await images.put({ bytes: png, contentType: "image/png" });
    expect(first.key).not.toBe(second.key);
  });

  it.each([Buffer.alloc(0), Buffer.from("not an image"), Buffer.alloc(MAX_PROFILE_IMAGE_BYTES + 1)])
  ("rejects invalid/oversized bytes before upload", async bytes => {
    await expect(images.put({ bytes, contentType: "image/png" })).rejects.toThrow("2 MiB");
    verify(s3.send(anything())).never();
  });

  it("rejects a type/signature mismatch and cleanup keys outside the image prefix", async () => {
    await expect(images.put({ bytes: png, contentType: "image/jpeg" })).rejects.toThrow("Profile image");
    await expect(images.put({ bytes: png, contentType: "toString" as ProfileImage["contentType"] })).rejects.toThrow("Profile image");
    await expect(images.delete("private/other-object")).rejects.toThrow("cleanup key");
    await expect(images.delete("image/../../other.png")).rejects.toThrow("cleanup key");
    verify(s3.send(anything())).never();
  });

  it("masks upload errors without returning a successful URL", async () => {
    when(s3.send(anything())).thenReject(new Error("private bucket details"));
    await expect(images.put({ bytes: png, contentType: "image/png" })).rejects.toThrow("Storage operation failed");
  });

  it("fails clearly on missing configuration without discovering credentials or making requests", () => {
    expect(() => storageConfig({})).toThrow("Missing storage configuration: AWS_REGION");
    const config = storageConfig({ AWS_REGION: "us-east-1", USERS_TABLE: "users", SESSIONS_TABLE: "sessions",
      FOLLOWS_TABLE: "follows", FOLLOWER_INDEX: "inverse", STORIES_TABLE: "stories", FEEDS_TABLE: "feeds", PROFILE_BUCKET: "profiles" });
    const factory = new AwsDAOFactory(config, { s3: instance(s3), document: instance(document) });
    expect(factory.users()).toBe(factory.users());
    expect(factory.sessions()).toBe(factory.sessions());
    expect(factory.follows()).toBe(factory.follows());
    expect(factory.stories()).toBe(factory.stories());
    expect(factory.feeds()).toBe(factory.feeds());
    expect(factory.profileImages()).toBe(factory.profileImages());
    verify(s3.send(anything())).never();
    verify(document.send(anything())).never();
  });
});
