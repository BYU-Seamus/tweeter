// AI-assisted: see AI-ATTRIBUTION.md
import { APIGatewayProxyHandler } from "aws-lambda";
import { Dto, TweeterResponse } from "tweeter-shared";
import { ConflictError, InvalidStorageInputError } from "../dao/Errors";
import { ServiceError } from "../service/ServiceError";

export class BadRequest extends Error {}
export type Body = Record<string, unknown>;
export function text(body: Body, field: string): string {
  const value = body[field];
  if (typeof value !== "string" || !value.trim()) throw new BadRequest(`${field} is required`);
  return value;
}
export function token(body: Body) {
  const value = body.authToken;
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new BadRequest("authToken is required");
  const auth = value as Body;
  const token = text(auth, "token");
  if (typeof auth.timestamp !== "number" || !Number.isFinite(auth.timestamp)) throw new BadRequest("Invalid authToken timestamp");
  return Dto.toToken({ token, timestamp: auth.timestamp });
}

export function user(body: Body, field: string) {
  const value = body[field];
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new BadRequest(`${field} must be a user object`);
  const dto = value as Body;
  if (typeof dto.firstName !== "string" || typeof dto.lastName !== "string" || typeof dto.imageUrl !== "string") {
    throw new BadRequest(`Invalid ${field} fields`);
  }
  return Dto.toUser({ firstName: dto.firstName, lastName: dto.lastName,
    alias: text(dto, "alias"), imageUrl: dto.imageUrl });
}

export function apiHandler(handle: (body: Body) => Promise<TweeterResponse>): APIGatewayProxyHandler {
  return async (event) => {
    const headers = { "Access-Control-Allow-Origin": "*", "Content-Type": "application/json" };
    try {
      let body: Body;
      try {
        const parsed: unknown = JSON.parse(event.isBase64Encoded ? Buffer.from(event.body || "", "base64").toString("utf8") : event.body || "");
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error();
        body = parsed as Body;
      } catch { throw new BadRequest("Request body must be a JSON object"); }
      const response = await handle(body);
      return { statusCode: 200, headers, body: JSON.stringify(response) };
    } catch (error) {
      const statusCode = error instanceof ServiceError ? error.statusCode :
        error instanceof BadRequest || error instanceof InvalidStorageInputError ? 400 :
        error instanceof ConflictError ? 409 : 500;
      const message = error instanceof ServiceError || error instanceof BadRequest || error instanceof InvalidStorageInputError
        ? error.message : error instanceof ConflictError ? "The requested change conflicts with stored data." : "Internal server error";
      return { statusCode, headers, body: JSON.stringify({ success: false, message }) };
    }
  };
}
