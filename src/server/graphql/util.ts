import { GraphQLScalarType, Kind } from "graphql";
import type { ZodType } from "zod";
import { badInput } from "./errors";

/** Opaque keyset cursor over (created_at, id): stable under concurrent inserts. */
export function encodeCursor(createdAt: Date | string, id: string): string {
  return Buffer.from(JSON.stringify([new Date(createdAt).toISOString(), id])).toString("base64url");
}

export function decodeCursor(cursor: string | null | undefined): { createdAt: string; id: string } | null {
  if (!cursor) return null;
  try {
    const [createdAt, id] = JSON.parse(Buffer.from(cursor, "base64url").toString("utf8")) as [string, string];
    if (Number.isNaN(Date.parse(createdAt)) || !/^[0-9a-f-]{36}$/i.test(id)) throw new Error("bad cursor");
    return { createdAt, id };
  } catch {
    throw badInput("Invalid pagination cursor.");
  }
}

export function clampFirst(first: number | null | undefined, fallback: number, max = 50): number {
  const n = first ?? fallback;
  if (!Number.isInteger(n) || n < 1) return fallback;
  return Math.min(n, max);
}

/** Fetch first+1 rows, return a page and its PageInfo. */
export function paginate<T extends { created_at: Date | string; id: string }>(rows: T[], first: number) {
  const hasNextPage = rows.length > first;
  const nodes = hasNextPage ? rows.slice(0, first) : rows;
  const last = nodes[nodes.length - 1];
  return { nodes, pageInfo: { hasNextPage, endCursor: last ? encodeCursor(last.created_at, last.id) : null } };
}

export function parseInput<T>(schema: ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (result.success) return result.data;
  const fieldErrors: Record<string, string> = {};
  for (const issue of result.error.issues) {
    const key = issue.path.join(".") || "_";
    if (!fieldErrors[key]) fieldErrors[key] = issue.message;
  }
  throw badInput(result.error.issues[0]?.message ?? "Please check your input.", fieldErrors);
}

export function isUuid(v: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
}

export function assertUuid(v: string, what = "id"): string {
  if (!isUuid(v)) throw badInput(`Invalid ${what}.`);
  return v;
}

export function relativeActivity(ts: Date | string | null): string | null {
  if (!ts) return null;
  const minutes = (Date.now() - new Date(ts).getTime()) / 60_000;
  if (minutes < 15) return "Active now";
  if (minutes < 60 * 24) return "Active today";
  if (minutes < 60 * 24 * 7) return "Active this week";
  return null;
}

export const DateTimeScalar = new GraphQLScalarType({
  name: "DateTime",
  description: "ISO-8601 timestamp",
  serialize(value) {
    if (value instanceof Date) return value.toISOString();
    if (typeof value === "string" && !Number.isNaN(Date.parse(value))) return new Date(value).toISOString();
    throw new TypeError("DateTime cannot represent an invalid value");
  },
  parseValue(value) {
    if (typeof value !== "string" || Number.isNaN(Date.parse(value))) throw new TypeError("DateTime must be an ISO-8601 string");
    return value;
  },
  parseLiteral(ast) {
    if (ast.kind !== Kind.STRING || Number.isNaN(Date.parse(ast.value))) throw new TypeError("DateTime must be an ISO-8601 string");
    return ast.value;
  },
});

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
export const DateScalar = new GraphQLScalarType({
  name: "Date",
  description: "Calendar date YYYY-MM-DD",
  serialize(value) {
    if (value instanceof Date) return value.toISOString().slice(0, 10);
    if (typeof value === "string" && DATE_RE.test(value.slice(0, 10))) return value.slice(0, 10);
    throw new TypeError("Date cannot represent an invalid value");
  },
  parseValue(value) {
    if (typeof value !== "string" || !DATE_RE.test(value)) throw new TypeError("Date must be YYYY-MM-DD");
    return value;
  },
  parseLiteral(ast) {
    if (ast.kind !== Kind.STRING || !DATE_RE.test(ast.value)) throw new TypeError("Date must be YYYY-MM-DD");
    return ast.value;
  },
});
