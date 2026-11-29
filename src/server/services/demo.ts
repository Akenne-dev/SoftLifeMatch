import "server-only";
import type { Queryable } from "@/server/db";

/**
 * A "demo persona" is a fictional seeded account that nobody can sign in to
 * (no password). Only personas may act automatically in demo mode; the demo
 * member account that visitors sign in with is also flagged is_demo but has a
 * password, so it is never automated.
 */
export const DEMO_PERSONA_CONDITION = `u.is_demo and u.role = 'USER'
  and not exists (select 1 from auth.users au where au.id = u.id and au.encrypted_password is not null)`;

export async function demoPersonaIds(q: Queryable, ids: string[]): Promise<string[]> {
  if (ids.length === 0) return [];
  const rows = await q.query<{ id: string }>(`select u.id from public.users u where u.id = any($1::uuid[]) and ${DEMO_PERSONA_CONDITION}`, [ids]);
  return rows.map((r) => r.id);
}
