import { mkdirSync } from "node:fs";
import type { Driver, Queryable, Row } from "./types";

/** PostgreSQL type OIDs whose default parsing we override for both drivers. */
const OID = { DATE: 1082, NUMERIC: 1700, INT8: 20 } as const;

function toQueryable(run: (sql: string, params: readonly unknown[]) => Promise<Row[]>): Queryable {
  return {
    async query<T = Row>(sql: string, params: readonly unknown[] = []) {
      return (await run(sql, params)) as T[];
    },
    async one<T = Row>(sql: string, params: readonly unknown[] = []) {
      const rows = (await run(sql, params)) as T[];
      return (rows[0] ?? null) as T | null;
    },
  };
}

/**
 * PGlite: real PostgreSQL compiled to WebAssembly, running in-process.
 * Used for demo mode (persisted to PGLITE_DATA_DIR) and tests (in-memory).
 */
export async function createPGliteDriver(dataDir: string | null): Promise<Driver> {
  const { PGlite, types } = await import("@electric-sql/pglite");
  if (dataDir) mkdirSync(dataDir, { recursive: true });
  // An explicit "memory://" is required: with an undefined first argument PGlite ignores the options.
  const db = new PGlite(dataDir ?? "memory://", {
    parsers: {
      [types.DATE]: (v: string) => v,
      [types.NUMERIC]: (v: string) => Number(v),
      [types.INT8]: (v: string) => Number(v),
    },
  });
  await db.waitReady;

  return {
    name: "pglite",
    async transaction<T>(fn: (q: Queryable) => Promise<T>) {
      return db.transaction(async (tx) =>
        fn(toQueryable(async (sql, params) => (await tx.query<Row>(sql, params as unknown[])).rows)),
      );
    },
    async exec(sql: string) {
      await db.exec(sql);
    },
    async close() {
      await db.close();
    },
  };
}

/** node-postgres pool: Supabase PostgreSQL or any PostgreSQL 15+ server. */
export async function createPostgresDriver(connectionString: string): Promise<Driver> {
  const pg = await import("pg");
  const { Pool, types } = pg.default ?? pg;
  types.setTypeParser(OID.DATE, (v: string) => v);
  types.setTypeParser(OID.NUMERIC, (v: string) => Number(v));
  types.setTypeParser(OID.INT8, (v: string) => Number(v));

  // TLS is controlled by the connection string (e.g. `?sslmode=verify-full`
  // with the Supabase CA certificate). Certificate checks are never disabled here.
  const pool = new Pool({ connectionString, max: 10, idleTimeoutMillis: 30_000 });
  // Hosted databases close idle connections, for example when they go to sleep.
  // The pool replaces them; without this listener Node would exit instead.
  pool.on("error", (error) => console.warn(`[db] idle connection closed: ${error.message}`));

  return {
    name: "postgres",
    async transaction<T>(fn: (q: Queryable) => Promise<T>) {
      const client = await pool.connect();
      try {
        await client.query("begin");
        const result = await fn(
          toQueryable(async (sql, params) => (await client.query(sql, params as unknown[])).rows as Row[]),
        );
        await client.query("commit");
        return result;
      } catch (error) {
        await client.query("rollback").catch(() => undefined);
        throw error;
      } finally {
        client.release();
      }
    },
    async exec(sql: string) {
      const client = await pool.connect();
      try {
        await client.query(sql);
      } finally {
        client.release();
      }
    },
    async close() {
      await pool.end();
    },
  };
}
