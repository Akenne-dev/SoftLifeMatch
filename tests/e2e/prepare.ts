/**
 * Prepares the disposable database for the browser tests: migrations plus one
 * admin account, created directly because no email provider runs during tests.
 */
import path from "node:path";
import { hashPassword } from "../../src/server/auth/password";
import { createDatabase } from "../../src/server/db/database";
import { createPGliteDriver } from "../../src/server/db/drivers";
import { runMigrations } from "../../src/server/db/migrate";
import { ADMIN } from "./accounts";

async function main() {
  const driver = await createPGliteDriver(path.resolve(process.env.PGLITE_DATA_DIR!));
  await runMigrations(driver, { includeLocalShim: true });
  const db = createDatabase(driver);
  const hash = await hashPassword(ADMIN.password);
  await db.asService(async (q) => {
    const row = await q.one<{ id: string }>(`insert into auth.users (email, encrypted_password, email_confirmed_at) values ($1, $2, now()) returning id`, [ADMIN.email, hash]);
    await q.query(
      `insert into public.users (id, email, date_of_birth, role, email_verified_at, onboarding_completed_at) values ($1, $2, '1985-01-01', 'ADMIN', now(), now())`,
      [row!.id, ADMIN.email],
    );
    await q.query(`insert into public.profiles (user_id, display_name, dating_enabled, friendship_enabled) values ($1, 'Site Admin', false, false)`, [row!.id]);
  });
  await db.close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
