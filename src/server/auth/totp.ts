import "server-only";
import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, randomInt } from "node:crypto";

/**
 * Time-based one-time passwords (RFC 6238, the kind authenticator apps make):
 * six digits that change every 30 seconds, from a secret only the member and the server know.
 */
const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
export const STEP_SECONDS = 30;

export function newSecret(): string {
  const bytes = randomBytes(20);
  let bits = 0;
  let value = 0;
  let out = "";
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += B32[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  return out;
}

function base32Decode(text: string): Buffer {
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const char of text.replace(/=+$/, "").toUpperCase()) {
    const index = B32.indexOf(char);
    if (index < 0) continue;
    value = (value << 5) | index;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

function hotp(secret: string, counter: number): string {
  const message = Buffer.alloc(8);
  message.writeBigUInt64BE(BigInt(counter));
  const hmac = createHmac("sha1", base32Decode(secret)).update(message).digest();
  const offset = hmac[hmac.length - 1]! & 15;
  const binary = ((hmac[offset]! & 127) << 24) | (hmac[offset + 1]! << 16) | (hmac[offset + 2]! << 8) | hmac[offset + 3]!;
  return String(binary % 1_000_000).padStart(6, "0");
}

export const stepAt = (now = Date.now()): number => Math.floor(now / 1000 / STEP_SECONDS);

/** The code an authenticator app shows right now. Exported for tests. */
export function codeAt(secret: string, now = Date.now()): string {
  return hotp(secret, stepAt(now));
}

/**
 * Checks a code, allowing one step either side for clock drift. Returns the step that matched, or null.
 * A step at or before `usedStep` is refused, so a code that was already accepted can't be reused.
 */
export function checkCode(secret: string, code: string, now = Date.now(), usedStep: number | null = null): number | null {
  const clean = code.replace(/\s+/g, "");
  if (!/^\d{6}$/.test(clean)) return null;
  const current = stepAt(now);
  for (const step of [current, current - 1, current + 1]) {
    if (usedStep !== null && step <= usedStep) continue;
    if (hotp(secret, step) === clean) return step;
  }
  return null;
}

export function otpauthUrl({ secret, account, issuer }: { secret: string; account: string; issuer: string }): string {
  return `otpauth://totp/${encodeURIComponent(issuer)}:${encodeURIComponent(account)}?secret=${secret}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=6&period=${STEP_SECONDS}`;
}

const keyFor = (appSecret: string) => createHash("sha256").update(`two-factor|${appSecret}`).digest();

/** The secret is kept encrypted, so a copy of the database alone can't generate codes. */
export function encryptSecret(secret: string, appSecret: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", keyFor(appSecret), iv);
  const body = Buffer.concat([cipher.update(secret, "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), body].map((b) => b.toString("base64url")).join(".");
}

export function decryptSecret(stored: string, appSecret: string): string {
  const [iv, tag, body] = stored.split(".").map((p) => Buffer.from(p, "base64url"));
  const decipher = createDecipheriv("aes-256-gcm", keyFor(appSecret), iv!);
  decipher.setAuthTag(tag!);
  return Buffer.concat([decipher.update(body!), decipher.final()]).toString("utf8");
}

/** One-time recovery codes such as "k7m2x-9qfrt". */
export function newRecoveryCodes(count = 8): string[] {
  const letters = "abcdefghjkmnpqrstuvwxyz23456789";
  const part = () => Array.from({ length: 5 }, () => letters[randomInt(letters.length)]).join("");
  return Array.from({ length: count }, () => `${part()}-${part()}`);
}

export const hashRecoveryCode = (code: string): string => createHash("sha256").update(code.trim().toLowerCase().replace(/\s+/g, "")).digest("hex");
