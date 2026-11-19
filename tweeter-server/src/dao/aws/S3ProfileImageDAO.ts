// AI-assisted: see AI-ATTRIBUTION.md
import { randomUUID } from "node:crypto";
import { DeleteObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { MAX_PROFILE_IMAGE_BYTES, ProfileImageDAO } from "../ProfileImageDAO";
import { ProfileImage } from "../Records";
import { InvalidStorageInputError } from "../Errors";
import { storageCall } from "./DynamoErrors";

export { MAX_PROFILE_IMAGE_BYTES } from "../ProfileImageDAO";
const extensions = { "image/png": "png", "image/jpeg": "jpg", "image/gif": "gif", "image/webp": "webp" };
export class S3ProfileImageDAO implements ProfileImageDAO {
  constructor(private readonly client: S3Client, private readonly bucket: string, private readonly region: string) {}
  async put(image: ProfileImage): Promise<{ key: string; url: string }> {
    const bytes = Buffer.from(image.bytes);
    const signatures: Record<ProfileImage["contentType"], boolean> = {
      "image/png": bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])),
      "image/jpeg": bytes.subarray(0, 3).equals(Buffer.from([255, 216, 255])),
      "image/gif": ["GIF87a", "GIF89a"].includes(bytes.subarray(0, 6).toString("ascii")),
      "image/webp": bytes.subarray(0, 4).toString("ascii") === "RIFF" && bytes.subarray(8, 12).toString("ascii") === "WEBP"
    };
    if (!bytes.length || bytes.length > MAX_PROFILE_IMAGE_BYTES ||
      !Object.hasOwn(signatures, image.contentType) || !signatures[image.contentType]) {
      throw new InvalidStorageInputError("Profile image must be PNG, JPEG, GIF, or WebP and no larger than 2 MiB");
    }
    const key = `image/${randomUUID()}.${extensions[image.contentType]}`;
    await storageCall(() => this.client.send(new PutObjectCommand({
      Bucket: this.bucket, Key: key, Body: bytes, ContentType: image.contentType,
      CacheControl: "public, max-age=31536000, immutable"
    })));
    return { key, url: `https://${this.bucket}.s3.${this.region}.amazonaws.com/${key}` };
  }
  async delete(key: string): Promise<void> {
    if (!/^image\/[a-f0-9-]{36}\.(png|jpg|gif|webp)$/.test(key)) {
      throw new InvalidStorageInputError("Invalid profile image cleanup key");
    }
    await storageCall(() => this.client.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: key })));
  }
}
