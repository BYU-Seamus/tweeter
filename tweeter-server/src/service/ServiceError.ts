// AI-assisted: see AI-ATTRIBUTION.md
/** Messages on these expected failures are safe to return to API clients. */
export class ServiceError extends Error {
  constructor(public readonly statusCode: number, message: string) { super(message); }
}
export class UnauthorizedError extends ServiceError {
  constructor() { super(401, "Session is invalid or expired. Please log in."); }
}
export class ForbiddenError extends ServiceError {
  constructor() { super(403, "This operation is not permitted for this account."); }
}
