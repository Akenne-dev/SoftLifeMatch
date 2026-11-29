/** Seed fictional demonstration data (idempotent: skips if demo data exists). Never run against production. */
import path from "node:path";
import { createDatabase } from "../src/server/db/database";
import { createPGliteDriver, createPostgresDriver } from "../src/server/db/drivers";
import { runMigrations } from "../src/server/db/migrate";
import { DEMO_ACCOUNTS, DEMO_PASSWORD, ensureDemoSeed } from "../src/server/db/seed";

async function main() {
  const provider = process.env.DATABASE_PROVIDER ?? "pglite";
  // "--demo-build" runs after every build and only acts for a demo deployment. Creating the
  // embedded database there, not on the first visit, keeps a small server within its memory.
  const demoBuild = process.argv.includes("--demo-build");
  if (demoBuild && !(provider === "pglite" && process.env.DEMO_MODE === "true")) return;
  if (!demoBuild && process.env.NODE_ENV === "production" && process.env.ALLOW_DEMO_SEED !== "true") {
    throw new Error("Refusing to seed demo data in production. Set ALLOW_DEMO_SEED=true for a staging demo.");
  }
  const driver =
    provider === "pglite"
      ? await createPGliteDriver(path.resolve(process.env.PGLITE_DATA_DIR ?? ".data/pglite"))
      : await createPostgresDriver(process.env.DATABASE_URL ?? "");
  await runMigrations(driver, { includeLocalShim: provider !== "supabase" });
  const db = createDatabase(driver);
  const seeded = await ensureDemoSeed(db, { log: (m) => console.log(m) });
  console.log(seeded ? "Demo data created." : "Demo data already present.");
  console.log(`Demo logins (password "${DEMO_PASSWORD}"):\n  ${Object.values(DEMO_ACCOUNTS).join("\n  ")}`);
  await db.close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
