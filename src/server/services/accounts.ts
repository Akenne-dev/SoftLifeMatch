import "server-only";
import type { AuthProvider } from "@/server/auth/providers";
import type { Database, Queryable } from "@/server/db";
import { audit } from "./activityLog";
import { deleteMedia } from "./storage";

/** The application rows every new account needs, whichever way the person signed up. */
export async function createAccountRecords(
  q: Queryable,
  input: { userId: string; email: string; displayName: string; dateOfBirth: string; referralCode?: string | null; emailVerified: boolean; ip?: string; action: string },
): Promise<void> {
  await q.query(`insert into public.users (id, email, date_of_birth, email_verified_at) values ($1, $2, $3, $4)`, [
    input.userId,
    input.email,
    input.dateOfBirth,
    input.emailVerified ? new Date().toISOString() : null,
  ]);
  await q.query(`insert into public.profiles (user_id, display_name) values ($1, $2)`, [input.userId, input.displayName]);
  await q.query(`insert into public.referrals (referrer_id, code) values ($1, $2)`, [input.userId, `SLM${input.userId.replace(/-/g, "").slice(0, 8).toUpperCase()}`]);
  if (input.referralCode) {
    await q.query(
      `insert into public.referrals (referrer_id, code, referred_user_id, redeemed_at)
       select referrer_id, code || '-' || substr(md5($2::text), 1, 6), $2::uuid, now() from public.referrals
       where upper(code) = upper($1) and referrer_id <> $2::uuid and referred_user_id is null limit 1
       on conflict do nothing`,
      [input.referralCode, input.userId],
    );
  }
  await audit(q, { actorId: input.userId, action: input.action, targetType: "user", targetId: input.userId, ip: input.ip });
}

/**
 * Permanently deletes an account: the sign-in, every row that belongs to the
 * person (database cascades) and the files they uploaded.
 */
export async function deleteAccountPermanently(db: Database, auth: AuthProvider, userId: string, by: { actorId: string; ip?: string }): Promise<void> {
  const files = await db.asService((q) =>
    q.query<{ path: string }>(
      `select storage_path as path from public.profile_photos where user_id = $1
       union select evidence_path from public.verification_records where user_id = $1 and evidence_path is not null
       union select media_path from public.messages where sender_id = $1 and media_path is not null
       union select cover_path from public.profiles where user_id = $1 and cover_path is not null
       union select voice_intro_path from public.profiles where user_id = $1 and voice_intro_path is not null`,
      [userId],
    ),
  );
  await auth.deleteIdentity(userId);
  await db.asService((q) =>
    audit(q, {
      actorId: by.actorId === userId ? null : by.actorId,
      action: by.actorId === userId ? "account.deleted" : "admin.account_deleted",
      targetType: "user",
      targetId: userId,
      ip: by.ip,
    }),
  );
  await deleteMedia(files.map((f) => f.path));
}
