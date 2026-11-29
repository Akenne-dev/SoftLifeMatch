/**
 * Apply SQL migrations.
 *   DATABASE_PROVIDER=pglite (default) → .data/pglite (includes the local auth shim)
 *   DATABASE_PROVIDER=postgres         → DATABASE_URL (includes the local auth shim)
 *   DATABASE_PROVIDER=supabase         → DATABASE_URL (Supabase already provides auth.*)
 * For Supabase you can equally use `supabase db push`; both read supabase/migrations.
 */
import path from "node:path";
import { createPGliteDriver, createPostgresDriver } from "../src/server/db/drivers";
import { runMigrations } from "../src/server/db/migrate";

async function main() {
  const provider = process.env.DATABASE_PROVIDER ?? "pglite";
  const driver =
    provider === "pglite"
      ? await createPGliteDriver(path.resolve(process.env.PGLITE_DATA_DIR ?? ".data/pglite"))
      : await createPostgresDriver(process.env.DATABASE_URL ?? "");
  const applied = await runMigrations(driver, { includeLocalShim: provider !== "supabase", log: (m) => console.log(m) });
  console.log(applied.length ? `Applied ${applied.length} migration(s).` : "Database is up to date.");
  await driver.close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
