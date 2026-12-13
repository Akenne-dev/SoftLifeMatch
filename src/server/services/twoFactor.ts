import "server-only";
import QRCode from "qrcode";
import { checkCode, decryptSecret, encryptSecret, hashRecoveryCode, newRecoveryCodes, newSecret, otpauthUrl } from "@/server/auth/totp";
import type { Database } from "@/server/db";

type Row = { secret_encrypted: string; enabled_at: Date | null; last_step: string | null; recovery_hashes: string[] };

const load = (db: Database, userId: string) =>
  db.asService((q) => q.one<Row>(`select secret_encrypted, enabled_at, last_step, recovery_hashes from public.user_two_factor where user_id = $1`, [userId]));

export async function twoFactorStatus(db: Database, userId: string): Promise<{ enabled: boolean; recoveryCodesLeft: number }> {
  const row = await load(db, userId);
  return row?.enabled_at ? { enabled: true, recoveryCodesLeft: row.recovery_hashes.length } : { enabled: false, recoveryCodesLeft: 0 };
}

export async function isTwoFactorOn(db: Database, userId: string): Promise<boolean> {
  return (await twoFactorStatus(db, userId)).enabled;
}

/** Makes a new secret (not yet active) and the QR picture the member scans with an authenticator app. */
export async function beginTwoFactorSetup(db: Database, appSecret: string, userId: string, account: string) {
  if (await isTwoFactorOn(db, userId)) return null;
  const secret = newSecret();
  await db.asService((q) =>
    q.query(
      `insert into public.user_two_factor (user_id, secret_encrypted) values ($1, $2)
       on conflict (user_id) do update set secret_encrypted = excluded.secret_encrypted, enabled_at = null, last_step = null, recovery_hashes = '{}'`,
      [userId, encryptSecret(secret, appSecret)],
    ),
  );
  const url = otpauthUrl({ secret, account, issuer: "SoftLifeMatch" });
  const qrSvg = await QRCode.toString(url, { type: "svg", margin: 1, width: 192, errorCorrectionLevel: "M" });
  return { secret, otpauthUrl: url, qrSvg };
}

/** Turns it on once the member proves their app shows the right code. Returns the recovery codes, shown once. */
export async function confirmTwoFactorSetup(db: Database, appSecret: string, userId: string, code: string): Promise<string[] | null> {
  const row = await load(db, userId);
  if (!row || row.enabled_at) return null;
  const step = checkCode(decryptSecret(row.secret_encrypted, appSecret), code);
  if (step === null) return null;
  const codes = newRecoveryCodes();
  await db.asService((q) =>
    q.query(`update public.user_two_factor set enabled_at = now(), last_step = $2, recovery_hashes = $3 where user_id = $1`, [userId, step, codes.map(hashRecoveryCode)]),
  );
  return codes;
}

/** A six-digit code from the app, or one of the recovery codes (each works once). */
export async function checkSecondFactor(db: Database, appSecret: string, userId: string, code: string): Promise<boolean> {
  const row = await load(db, userId);
  if (!row?.enabled_at) return false;
  const used = row.last_step === null ? null : Number(row.last_step);
  const step = checkCode(decryptSecret(row.secret_encrypted, appSecret), code, Date.now(), used);
  if (step !== null) {
    // Only the first of two simultaneous attempts with the same code wins.
    const won = await db.asService((q) =>
      q.one(`update public.user_two_factor set last_step = $2 where user_id = $1 and (last_step is null or last_step < $2) returning user_id`, [userId, step]),
    );
    return Boolean(won);
  }
  const hash = hashRecoveryCode(code);
  if (!row.recovery_hashes.includes(hash)) return false;
  const spent = await db.asService((q) =>
    q.one(`update public.user_two_factor set recovery_hashes = array_remove(recovery_hashes, $2) where user_id = $1 and $2 = any(recovery_hashes) returning user_id`, [userId, hash]),
  );
  return Boolean(spent);
}

export async function disableTwoFactor(db: Database, userId: string): Promise<void> {
  await db.asService((q) => q.query(`delete from public.user_two_factor where user_id = $1`, [userId]));
}

/** Replaces the recovery codes (the old ones stop working). */
export async function newRecoverySet(db: Database, userId: string): Promise<string[]> {
  const codes = newRecoveryCodes();
  await db.asService((q) => q.query(`update public.user_two_factor set recovery_hashes = $2 where user_id = $1 and enabled_at is not null`, [userId, codes.map(hashRecoveryCode)]));
  return codes;
}
