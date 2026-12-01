import "server-only";
import { createHash } from "node:crypto";
import { createRemoteJWKSet, jwtVerify, SignJWT, type JWTVerifyGetKey } from "jose";
import type { Database } from "@/server/db";
import type { ServerEnv } from "@/server/env";
import { audit } from "@/server/services/activityLog";
import { randomToken } from "./providers";

/**
 * "Continue with Google": OAuth 2.0 authorisation code flow with PKCE
 * (https://developers.google.com/identity/openid-connect/openid-connect).
 * The state, nonce and code verifier travel in a signed, short-lived cookie, and
 * the ID token is verified against Google's published keys.
 */

export const OAUTH_COOKIE = "slm_oauth";
/** Set when Google sign-in was started from the staff sign-in page. */
export const ADMIN_RETURN_COOKIE = "slm_google_admin";
export const GOOGLE_SIGNUP_COOKIE = "slm_google_signup";
const OAUTH_TTL = 10 * 60;
const SIGNUP_TTL = 30 * 60;

export interface GoogleProfile {
  subject: string;
  email: string;
  name: string;
}

export function googleRedirectUri(env: ServerEnv): string {
  return new URL("/api/auth/google/callback", env.APP_URL).toString();
}

const key = (secret: string) => new TextEncoder().encode(secret);

async function seal(claims: Record<string, string>, audience: string, ttl: number, secret: string): Promise<string> {
  return new SignJWT(claims).setProtectedHeader({ alg: "HS256" }).setIssuer("softlifematch").setAudience(audience).setIssuedAt().setExpirationTime(`${ttl}s`).sign(key(secret));
}

async function open(token: string | undefined, audience: string, secret: string): Promise<Record<string, unknown> | null> {
  if (!token) return null;
  try {
    return (await jwtVerify(token, key(secret), { issuer: "softlifematch", audience, algorithms: ["HS256"] })).payload;
  } catch {
    return null;
  }
}

export async function beginGoogleSignIn(env: ServerEnv): Promise<{ url: string; cookie: string; maxAge: number }> {
  const state = randomToken(24);
  const nonce = randomToken(24);
  const verifier = randomToken(48);
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID as string,
    redirect_uri: googleRedirectUri(env),
    response_type: "code",
    scope: "openid email profile",
    state,
    nonce,
    code_challenge: createHash("sha256").update(verifier).digest("base64url"),
    code_challenge_method: "S256",
    prompt: "select_account",
  }).toString();
  return { url: url.toString(), cookie: await seal({ state, nonce, verifier }, "google-oauth", OAUTH_TTL, env.sessionSecret), maxAge: OAUTH_TTL };
}

let googleKeys: JWTVerifyGetKey | null = null;

/** Exchanges the code Google sent back and returns the verified account. Null when anything doesn't check out. */
export async function finishGoogleSignIn(
  env: ServerEnv,
  input: { code: string; state: string; cookie: string | undefined },
  /** Replaced in tests, which sign tokens with their own key. */
  keys?: JWTVerifyGetKey,
): Promise<GoogleProfile | null> {
  const saved = await open(input.cookie, "google-oauth", env.sessionSecret);
  if (!saved || saved.state !== input.state) return null;
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code: input.code,
      client_id: env.GOOGLE_CLIENT_ID as string,
      client_secret: env.GOOGLE_CLIENT_SECRET as string,
      redirect_uri: googleRedirectUri(env),
      grant_type: "authorization_code",
      code_verifier: String(saved.verifier),
    }),
  });
  const body = (await res.json().catch(() => null)) as { id_token?: string } | null;
  if (!res.ok || !body?.id_token) return null;
  try {
    googleKeys ??= createRemoteJWKSet(new URL("https://www.googleapis.com/oauth2/v3/certs"));
    const { payload } = await jwtVerify(body.id_token, keys ?? googleKeys, {
      issuer: ["https://accounts.google.com", "accounts.google.com"],
      audience: env.GOOGLE_CLIENT_ID,
      algorithms: ["RS256"],
    });
    if (payload.nonce !== saved.nonce || payload.email_verified !== true || typeof payload.email !== "string" || !payload.sub) return null;
    const email = payload.email.toLowerCase();
    return { subject: payload.sub, email, name: typeof payload.name === "string" ? payload.name : email.split("@")[0]! };
  } catch {
    return null;
  }
}

/**
 * Finds the account for a verified Google profile, linking it by email if needed.
 * Returns null when the person has no account yet.
 */
export async function findGoogleAccount(db: Database, profile: GoogleProfile): Promise<string | null> {
  return db.asService(async (q) => {
    const linked = await q.one<{ user_id: string }>(`select user_id from public.oauth_identities where provider = 'GOOGLE' and subject = $1`, [profile.subject]);
    if (linked) return linked.user_id;
    const user = await q.one<{ id: string; email_verified_at: Date | null }>(
      `select id, email_verified_at from public.users where lower(email) = lower($1) and deleted_at is null`,
      [profile.email],
    );
    if (!user) return null;
    if (!user.email_verified_at) {
      // Whoever registered this address never proved they own it, and Google just
      // did. Their password and any open sessions stop working, so nobody can
      // prepare an account in advance and wait for its owner to arrive.
      await q.query(`update auth.users set encrypted_password = null, email_confirmed_at = now(), updated_at = now() where id = $1`, [user.id]);
      await q.query(`update public.users set email_verified_at = now(), sessions_valid_after = $2 where id = $1`, [user.id, new Date(Math.floor(Date.now() / 1000) * 1000).toISOString()]);
    }
    await q.query(`insert into public.oauth_identities (provider, subject, user_id) values ('GOOGLE', $1, $2) on conflict do nothing`, [profile.subject, user.id]);
    await audit(q, { actorId: user.id, action: "auth.google_linked", targetType: "user", targetId: user.id });
    return user.id;
  });
}

export async function sealGoogleSignup(env: ServerEnv, profile: GoogleProfile): Promise<{ cookie: string; maxAge: number }> {
  return { cookie: await seal({ subject: profile.subject, email: profile.email, name: profile.name }, "google-signup", SIGNUP_TTL, env.sessionSecret), maxAge: SIGNUP_TTL };
}

export async function openGoogleSignup(env: ServerEnv, cookie: string | undefined): Promise<GoogleProfile | null> {
  const p = await open(cookie, "google-signup", env.sessionSecret);
  return p ? { subject: String(p.subject), email: String(p.email), name: String(p.name) } : null;
}
