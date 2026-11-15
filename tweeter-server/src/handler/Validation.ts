// AI-assisted: see AI-ATTRIBUTION.md
export class BadRequestError extends Error {}

export function object(value: unknown): Record<string, unknown> {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    throw new BadRequestError("Expected a JSON object");
  }
  return value as Record<string, unknown>;
}

export function strings(value: Record<string, unknown>, ...fields: string[]): void {
  for (const field of fields) {
    if (typeof value[field] !== "string" || !(value[field] as string).trim()) {
      throw new BadRequestError(`${field} is required`);
    }
  }
}

export function user(value: unknown): void {
  strings(object(value), "firstName", "lastName", "alias", "imageUrl");
}

export function status(value: unknown): void {
  const dto = object(value);
  strings(dto, "post");
  user(dto.user);
  if (typeof dto.timestamp !== "number" || !Number.isFinite(dto.timestamp)) {
    throw new BadRequestError("Invalid status timestamp");
  }
}

export function token(value: unknown): void {
  const dto = object(value);
  strings(dto, "token");
  if (typeof dto.timestamp !== "number" || !Number.isFinite(dto.timestamp)) {
    throw new BadRequestError("Invalid token timestamp");
  }
}

export function page(value: Record<string, unknown>, kind: "user" | "status"): void {
  strings(value, "userAlias");
  if (!Number.isInteger(value.pageSize) || (value.pageSize as number) < 1 || (value.pageSize as number) > 100) {
    throw new BadRequestError("pageSize must be an integer from 1 to 100");
  }
  if (value.lastItem !== null) {
    (kind === "user" ? user : status)(value.lastItem);
  }
}

// Direct Lambda integration: Gateway maps tagged errors to HTTP status codes.
export function handler<REQ, RES>(
  validate: (request: Record<string, unknown>) => void,
  operation: (request: REQ) => Promise<RES>,
): (event: unknown) => Promise<RES> {
  return async (event: unknown): Promise<RES> => {
    try {
      const request = object(event);
      validate(request);
      return await operation(request as REQ);
    } catch (error) {
      if (error instanceof BadRequestError) {
        throw new Error(`[bad-request] ${error.message}`);
      }
      // Never log bodies, passwords, image data, or tokens.
      console.error("Server operation failed", error instanceof Error ? error.name : "UnknownError");
      throw new Error("[internal-server-error] Server operation failed");
    }
  };
}
