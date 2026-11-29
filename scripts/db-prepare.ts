/**
 * Runs after every build and brings the database up to date, so a deployment never
 * serves an app that is newer than its tables.
 *   DATABASE_PROVIDER=postgres / supabase → migrates DATABASE_URL
 *   PGlite on Render                      → creates it now, within the memory limit
 * A local build with the embedded database does nothing.
 */
import path from "node:path";
import { createPGliteDriver, createPostgresDriver } from "../src/server/db/drivers";
import { runMigrations } from "../src/server/db/migrate";

async function main() {
  const provider = process.env.DATABASE_PROVIDER ?? "pglite";
  if (provider === "pglite" && process.env.RENDER !== "true") return;
  if (provider !== "pglite" && !process.env.DATABASE_URL) throw new Error(`DATABASE_URL is required when DATABASE_PROVIDER=${provider}`);
  const driver =
    provider === "pglite"
      ? await createPGliteDriver(path.resolve(process.env.PGLITE_DATA_DIR ?? ".data/pglite"))
      : await createPostgresDriver(process.env.DATABASE_URL as string);
  const applied = await runMigrations(driver, { includeLocalShim: provider !== "supabase", log: (m) => console.log(m) });
  console.log(applied.length ? `Applied ${applied.length} migration(s).` : "Database is up to date.");
  await driver.close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
