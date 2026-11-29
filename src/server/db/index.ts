import "server-only";
import path from "node:path";
import { env } from "@/server/env";
import { createDatabase } from "./database";
import { createPGliteDriver, createPostgresDriver } from "./drivers";
import { runMigrations } from "./migrate";
import type { Database } from "./types";

export type { Database, Queryable, Row } from "./types";

declare global {
  // Survives Next.js hot reloads in development.
  var __softlifeDb: Promise<Database> | undefined;
}

async function boot(): Promise<Database> {
  const e = env();
  if (e.DATABASE_PROVIDER === "pglite") {
    const driver = await createPGliteDriver(path.resolve(/*turbopackIgnore: true*/ process.cwd(), e.PGLITE_DATA_DIR));
    // Demo mode is zero-config: migrate and seed the embedded database on first use.
    const applied = await runMigrations(driver, {
      includeLocalShim: true,
      log: (m) => console.info(`[db] ${m}`),
    });
    const db = createDatabase(driver);
    if (e.demoMode) {
      const { ensureDemoSeed } = await import("./seed");
      await ensureDemoSeed(db, { log: (m) => console.info(`[seed] ${m}`) });
    }
    if (applied.length > 0) console.info(`[db] ${applied.length} migration(s) applied to PGlite`);
    return db;
  }

  // Supabase / PostgreSQL: migrations are applied out-of-band (supabase db push
  // or `npm run db:migrate`), never implicitly at request time.
  const driver = await createPostgresDriver(e.DATABASE_URL as string);
  return createDatabase(driver);
}

export function getDb(): Promise<Database> {
  if (!globalThis.__softlifeDb) {
    globalThis.__softlifeDb = boot().catch((error) => {
      globalThis.__softlifeDb = undefined;
      throw error;
    });
  }
  return globalThis.__softlifeDb;
}
