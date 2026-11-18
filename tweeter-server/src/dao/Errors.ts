// AI-assisted: see AI-ATTRIBUTION.md
/** Adapter-neutral errors: services must not depend on AWS exception types. */
export class ConflictError extends Error {}
export class InvalidStorageInputError extends Error {}
export class StorageError extends Error {}
