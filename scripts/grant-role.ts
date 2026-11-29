/** Grant a staff role: npm run admin:grant -- someone@example.com ADMIN */
import path from "node:path";
import { createDatabase } from "../src/server/db/database";
import { createPGliteDriver, createPostgresDriver } from "../src/server/db/drivers";

async function main() {
  const [email, role = "ADMIN"] = process.argv.slice(2);
  if (!email || !["USER", "MODERATOR", "ADMIN"].includes(role)) throw new Error("Usage: npm run admin:grant -- <email> [USER|MODERATOR|ADMIN]");
  const provider = process.env.DATABASE_PROVIDER ?? "pglite";
  const driver = provider === "pglite" ? await createPGliteDriver(path.resolve(process.env.PGLITE_DATA_DIR ?? ".data/pglite")) : await createPostgresDriver(process.env.DATABASE_URL ?? "");
  const db = createDatabase(driver);
  const rows = await db.asService(async (q) => {
    const updated = await q.query<{ id: string }>(`update public.users set role = $2 where lower(email) = lower($1) returning id`, [email, role]);
    if (updated[0]) await q.query(`insert into public.audit_logs (action, target_type, target_id, metadata) values ('admin.role_granted_cli', 'user', $1, $2::jsonb)`, [updated[0].id, JSON.stringify({ role })]);
    return updated;
  });
  console.log(rows.length ? `${email} is now ${role}.` : `No user with email ${email}.`);
  await db.close();
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
