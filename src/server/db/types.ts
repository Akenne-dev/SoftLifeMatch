/**
 * Minimal, driver-agnostic database contracts.
 *
 * Every query runs inside a transaction that is opened either
 *   - asUser(userId): `SET LOCAL ROLE authenticated` + JWT claims, so
 *     PostgreSQL Row Level Security applies exactly as it does on Supabase; or
 *   - asService(): the privileged server role (bypasses RLS). Only server code
 *     that has already performed an explicit authorisation check may use it.
 */
export type Row = Record<string, unknown>;

export interface Queryable {
  query<T = Row>(sql: string, params?: readonly unknown[]): Promise<T[]>;
  one<T = Row>(sql: string, params?: readonly unknown[]): Promise<T | null>;
}

export interface Driver {
  readonly name: "pglite" | "postgres";
  transaction<T>(fn: (q: Queryable) => Promise<T>): Promise<T>;
  /** Execute a multi-statement SQL script (migrations). */
  exec(sql: string): Promise<void>;
  close(): Promise<void>;
}

export interface Database {
  readonly driver: Driver;
  asUser<T>(userId: string, fn: (q: Queryable) => Promise<T>): Promise<T>;
  asService<T>(fn: (q: Queryable) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

export class NestedTransactionError extends Error {
  constructor() {
    super(
      "Nested database transactions are not supported. Finish the current asUser/asService call before starting another.",
    );
    this.name = "NestedTransactionError";
  }
}
