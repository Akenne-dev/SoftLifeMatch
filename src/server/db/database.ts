import { AsyncLocalStorage } from "node:async_hooks";
import type { Database, Driver, Queryable } from "./types";
import { NestedTransactionError } from "./types";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Wraps a driver with the two access modes used throughout the server.
 * An AsyncLocalStorage guard turns accidental nesting (which would deadlock
 * PGlite's single connection) into an immediate, descriptive error.
 */
export function createDatabase(driver: Driver): Database {
  const inTransaction = new AsyncLocalStorage<boolean>();

  async function run<T>(fn: (q: Queryable) => Promise<T>, setup?: (q: Queryable) => Promise<void>): Promise<T> {
    if (inTransaction.getStore()) throw new NestedTransactionError();
    return inTransaction.run(true, () =>
      driver.transaction(async (q) => {
        if (setup) await setup(q);
        return fn(q);
      }),
    );
  }

  return {
    driver,
    asUser(userId, fn) {
      if (!UUID_RE.test(userId)) throw new Error("asUser requires a valid user id");
      return run(fn, async (q) => {
        const claims = JSON.stringify({ sub: userId, role: "authenticated" });
        await q.query(
          "select set_config('request.jwt.claims', $1, true), set_config('request.jwt.claim.sub', $2, true)",
          [claims, userId],
        );
        await q.query("set local role authenticated");
      });
    },
    asService(fn) {
      return run(fn);
    },
    close() {
      return driver.close();
    },
  };
}
