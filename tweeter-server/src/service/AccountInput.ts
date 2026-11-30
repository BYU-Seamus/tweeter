// AI-assisted: see AI-ATTRIBUTION.md
import { RegisterRequest } from "tweeter-shared";
import { MAX_PROFILE_IMAGE_BYTES } from "../dao/ProfileImageDAO";
import { ProfileImage } from "../dao/Records";
import { ServiceError } from "./ServiceError";

export function validateCredentials(alias: string, password: string): void {
  if (!alias.trim() || Buffer.byteLength(alias, "utf8") > 100) {
    throw new ServiceError(400, "Alias is required and must be at most 100 bytes.");
  }
  // bcrypt truncates after 72 UTF-8 bytes; reject rather than silently equate passwords.
  if (!password.trim() || Buffer.byteLength(password, "utf8") > 72) {
    throw new ServiceError(400, "Password is required and must be at most 72 UTF-8 bytes.");
  }
}

function validateRegistrationAlias(alias: string): void {
  if (!/^@?[A-Za-z0-9_-]{1,99}$/.test(alias)) {
    throw new ServiceError(400, "Alias may contain only letters, numbers, underscores, or hyphens, with an optional @ prefix.");
  }
}

/** Bound encoded input before regex validation/decoding; the DAO verifies signatures. */
export function registrationImage(request: RegisterRequest): ProfileImage {
  validateCredentials(request.alias, request.password);
  validateRegistrationAlias(request.alias);
  if (!request.firstName.trim() || !request.lastName.trim()) throw new ServiceError(400, "First and last names are required.");
  const encoded = request.imageStringBase64;
  validateImageEncoding(encoded);
  const types: Record<string, ProfileImage["contentType"]> = {
    png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp"
  };
  const extension = request.imageFileExtension.toLowerCase();
  if (!Object.hasOwn(types, extension)) throw new ServiceError(400, "Profile image must be PNG, JPEG, GIF, or WebP.");
  const bytes = Buffer.from(encoded, "base64");
  if (!bytes.length || bytes.length > MAX_PROFILE_IMAGE_BYTES) {
    throw new ServiceError(400, "Profile image must be no larger than 2 MiB.");
  }
  return { bytes, contentType: types[extension] };
}

export function validateImageEncoding(encoded: string): void {
  if (encoded.length > 4 * Math.ceil(MAX_PROFILE_IMAGE_BYTES / 3)) {
    throw new ServiceError(400, "Profile image must be no larger than 2 MiB.");
  }
  if (!encoded || !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(encoded)) {
    throw new ServiceError(400, "Invalid base64 image");
  }
}
