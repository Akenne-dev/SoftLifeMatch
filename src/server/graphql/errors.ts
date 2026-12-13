import { GraphQLError } from "graphql";

/**
 * Application errors are the ONLY errors whose messages reach clients.
 * Anything else (driver errors, bugs, constraint names) is masked to a generic
 * message with a request id, and logged/reported server-side.
 */
export type ErrorCode =
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "BAD_USER_INPUT"
  | "CONFLICT"
  | "RATE_LIMITED"
  | "INSUFFICIENT_BALANCE"
  | "NOT_CONFIGURED"
  | "TWO_FACTOR_REQUIRED"
  | "ACCOUNT_RESTRICTED"
  | "QUERY_TOO_COMPLEX";

export class AppError extends GraphQLError {
  constructor(code: ErrorCode, message: string, extra: Record<string, unknown> = {}) {
    super(message, { extensions: { code, ...extra } });
  }
}

export const unauthenticated = () => new AppError("UNAUTHENTICATED", "Please sign in to continue.");
export const forbidden = (message = "You don't have permission to do that.") => new AppError("FORBIDDEN", message);
export const notFound = (what = "That item") => new AppError("NOT_FOUND", `${what} wasn't found or isn't available.`);
export const badInput = (message: string, fieldErrors?: Record<string, string>) =>
  new AppError("BAD_USER_INPUT", message, fieldErrors ? { fieldErrors } : {});
export const notConfigured = (service: string, detail: string) =>
  new AppError("NOT_CONFIGURED", detail, { service });

interface PgLikeError {
  code?: string;
  message?: string;
  hint?: string;
}

function isPgError(e: unknown): e is PgLikeError {
  return typeof e === "object" && e !== null && "code" in e && typeof (e as PgLikeError).code === "string";
}

/**
 * Converts errors raised deliberately by our SQL functions into AppErrors.
 * Our functions use these SQLSTATEs with human-readable messages; generic
 * driver errors (RLS violations, constraint names) get safe generic text.
 */
export function fromDatabaseError(e: unknown): AppError | null {
  if (!isPgError(e)) return null;
  const message = e.message ?? "";
  switch (e.code) {
    case "28000":
      return unauthenticated();
    case "42501":
      if (/row-level security|permission denied/i.test(message)) return forbidden();
      return forbidden(message);
    case "P0002":
      return new AppError("NOT_FOUND", message || "Not found.");
    case "22023":
      return badInput(message || "Invalid input.");
    case "54000":
      return new AppError("RATE_LIMITED", message || "Slow down a little and try again shortly.");
    case "P0001":
      if (e.hint === "INSUFFICIENT_BALANCE") return new AppError("INSUFFICIENT_BALANCE", message);
      return badInput(message);
    case "23505":
      return new AppError("CONFLICT", "That already exists.");
    case "23514":
      if (/adults aged 18/i.test(message)) return badInput(message);
      return badInput("Some of the details provided aren't valid.");
    case "23503":
      return badInput("A referenced item doesn't exist.");
    default:
      return null;
  }
}

/** Wrap a resolver body so database errors become safe, typed AppErrors. */
export async function guard<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof GraphQLError) throw e;
    const mapped = fromDatabaseError(e);
    if (mapped) throw mapped;
    throw e;
  }
}
