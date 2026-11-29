import "server-only";
import { createHash, randomBytes } from "node:crypto";
import type { Database } from "@/server/db";
import type { ServerEnv } from "@/server/env";
import { AppError, badInput } from "@/server/graphql/errors";
import { CookieJar } from "./cookies";
import { dummyVerify, hashPassword, verifyPassword } from "./password";
import { SESSION_COOKIE, SESSION_TTL_SECONDS, signSession, verifySession } from "./session";

export interface AuthIdentity {
  userId: string;
  /** When the session was issued (seconds since 1970), for local sessions. */
  issuedAt?: number;
}

export interface AuthProvider {
  readonly name: "local" | "supabase";
  resolveIdentity(jar: CookieJar): Promise<AuthIdentity | null>;
  /** Creates the auth identity. The caller creates public.users in the same request. */
  createIdentity(input: { email: string; password: string; displayName: string }): Promise<{ userId: string; emailConfirmed: boolean }>;
  /** Removes the sign-in and, through database cascades, everything belonging to it. */
  deleteIdentity(userId: string): Promise<void>;
  startSession(userId: string, jar: CookieJar): Promise<void>;
  login(email: string, password: string, jar: CookieJar): Promise<AuthIdentity>;
  logout(jar: CookieJar): Promise<void>;
  refresh(identity: AuthIdentity, jar: CookieJar): Promise<void>;
  /** Returns a reset token only for local mode (it is emailed); Supabase emails its own link. */
  beginPasswordReset(email: string): Promise<{ userId: string; token: string } | { delegated: true } | null>;
  completePasswordReset(token: string, newPassword: string, jar: CookieJar): Promise<void>;
}

export function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

export function randomToken(bytes = 32): string {
  return randomBytes(bytes).toString("base64url");
}

function cookieOptions(env: ServerEnv) {
  return { httpOnly: true, secure: env.NODE_ENV === "production", sameSite: "lax" as const, path: "/" };
}

/**
 * Local provider: accounts stored in this app's own database (any PostgreSQL).
 * Passwords are scrypt-hashed in auth.users; sessions are signed JWT cookies.
 */
export function createLocalAuthProvider(db: Database, env: ServerEnv): AuthProvider {
  return {
    name: "local",
    async resolveIdentity(jar) {
      const token = jar.get(SESSION_COOKIE);
      if (!token) return null;
      const session = await verifySession(token, env.sessionSecret);
      return session ? { userId: session.userId, issuedAt: session.issuedAt } : null;
    },
    async createIdentity({ email, password }) {
      const passwordHash = await hashPassword(password);
      return db.asService(async (q) => {
        const exists = await q.one(`select 1 from auth.users where lower(email) = lower($1)`, [email]);
        if (exists) throw new AppError("CONFLICT", "An account with this email already exists. Try signing in instead.");
        const row = await q.one<{ id: string }>(
          `insert into auth.users (email, encrypted_password) values ($1, $2) returning id`,
          [email, passwordHash],
        );
        return { userId: row!.id, emailConfirmed: false };
      });
    },
    async deleteIdentity(userId) {
      await db.asService((q) => q.query(`delete from auth.users where id = $1`, [userId]));
    },
    async startSession(userId, jar) {
      jar.set(SESSION_COOKIE, await signSession(userId, env.sessionSecret), { ...cookieOptions(env), maxAge: SESSION_TTL_SECONDS });
    },
    async login(email, password, jar) {
      const row = await db.asService((q) =>
        q.one<{ id: string; encrypted_password: string | null }>(
          `select id, encrypted_password from auth.users where lower(email) = lower($1)`,
          [email],
        ),
      );
      if (!row) {
        await dummyVerify(); // equalise timing so emails can't be enumerated
        throw new AppError("UNAUTHENTICATED", "That email and password don't match. Please try again.");
      }
      if (!(await verifyPassword(password, row.encrypted_password))) {
        throw new AppError("UNAUTHENTICATED", "That email and password don't match. Please try again.");
      }
      await this.startSession(row.id, jar);
      return { userId: row.id };
    },
    async logout(jar) {
      jar.delete(SESSION_COOKIE, cookieOptions(env));
    },
    async refresh(identity, jar) {
      await this.startSession(identity.userId, jar);
    },
    async beginPasswordReset(email) {
      const row = await db.asService((q) => q.one<{ id: string }>(`select id from auth.users where lower(email) = lower($1)`, [email]));
      if (!row) return null;
      const token = randomToken();
      await db.asService(async (q) => {
        await q.query(`update public.verification_records set status = 'EXPIRED' where user_id = $1 and kind = 'PASSWORD_RESET' and status = 'PENDING'`, [row.id]);
        await q.query(
          `insert into public.verification_records (user_id, kind, secret_hash, expires_at) values ($1, 'PASSWORD_RESET', $2, now() + interval '1 hour')`,
          [row.id, sha256(token)],
        );
      });
      return { userId: row.id, token };
    },
    async completePasswordReset(token, newPassword, jar) {
      const record = await db.asService((q) =>
        q.one<{ id: string; user_id: string }>(
          `select id, user_id from public.verification_records
           where kind = 'PASSWORD_RESET' and status = 'PENDING' and secret_hash = $1 and expires_at > now()`,
          [sha256(token)],
        ),
      );
      if (!record) throw badInput("This reset link has expired or was already used. Request a new one.");
      const passwordHash = await hashPassword(newPassword);
      await db.asService(async (q) => {
        await q.query(`update auth.users set encrypted_password = $2, email_confirmed_at = coalesce(email_confirmed_at, now()), updated_at = now() where id = $1`, [record.user_id, passwordHash]);
        // The link arrived by email, so the address is theirs. Older sessions are signed out.
        await q.query(`update public.users set email_verified_at = coalesce(email_verified_at, now()), sessions_valid_after = $2 where id = $1`, [
          record.user_id,
          new Date(Math.floor(Date.now() / 1000) * 1000).toISOString(),
        ]);
        await q.query(`update public.verification_records set status = 'APPROVED', reviewed_at = now() where id = $1`, [record.id]);
      });
      await this.startSession(record.user_id, jar);
    },
  };
}

/**
 * Supabase Auth provider. Active when NEXT_PUBLIC_SUPABASE_URL,
 * NEXT_PUBLIC_SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY are configured.
 * Sessions live in Supabase's own cookies (managed by @supabase/ssr); the
 * identity is always verified with Supabase (`auth.getUser()`), never decoded
 * from an unverified cookie.
 *
 * NOTE: implemented against the documented Supabase APIs but not yet exercised
 * against a live project (no credentials were available). See docs/INTEGRATIONS.md.
 */
export async function createSupabaseAuthProvider(env: ServerEnv): Promise<AuthProvider> {
  const { createServerClient } = await import("@supabase/ssr");
  const { createClient } = await import("@supabase/supabase-js");
  const url = env.NEXT_PUBLIC_SUPABASE_URL as string;
  const anon = env.NEXT_PUBLIC_SUPABASE_ANON_KEY as string;
  const admin = createClient(url, env.SUPABASE_SERVICE_ROLE_KEY as string, { auth: { persistSession: false, autoRefreshToken: false } });

  const client = (jar: CookieJar) =>
    createServerClient(url, anon, {
      cookies: {
        getAll: () => jar.all(),
        setAll: (cookies) => {
          for (const c of cookies) {
            jar.set(c.name, c.value, {
              httpOnly: c.options?.httpOnly ?? true,
              secure: c.options?.secure ?? env.NODE_ENV === "production",
              sameSite: (c.options?.sameSite as "lax" | "strict" | "none" | undefined) ?? "lax",
              path: c.options?.path ?? "/",
              maxAge: c.options?.maxAge,
            });
          }
        },
      },
    });

  return {
    name: "supabase",
    async resolveIdentity(jar) {
      const { data, error } = await client(jar).auth.getUser();
      if (error || !data.user) return null;
      return { userId: data.user.id };
    },
    async createIdentity({ email, password, displayName }) {
      const { data, error } = await client(new CookieJar(null)).auth.signUp({
        email,
        password,
        options: { emailRedirectTo: `${env.APP_URL}/api/auth/callback?next=/onboarding`, data: { display_name: displayName } },
      });
      if (error || !data.user) throw badInput(error?.message ?? "We couldn't create your account. Please try again.");
      return { userId: data.user.id, emailConfirmed: Boolean(data.user.email_confirmed_at) };
    },
    async deleteIdentity(userId) {
      const { error } = await admin.auth.admin.deleteUser(userId);
      if (error) throw new Error(`Supabase could not delete the account: ${error.message}`);
    },
    async startSession() {
      // Supabase issues its session cookies during signInWithPassword / the email callback.
    },
    async login(email, password, jar) {
      const { data, error } = await client(jar).auth.signInWithPassword({ email, password });
      if (error || !data.user) throw new AppError("UNAUTHENTICATED", "That email and password don't match. Please try again.");
      return { userId: data.user.id };
    },
    async logout(jar) {
      await client(jar).auth.signOut();
    },
    async refresh(_identity, jar) {
      await client(jar).auth.refreshSession();
    },
    async beginPasswordReset(email) {
      await client(new CookieJar(null)).auth.resetPasswordForEmail(email, {
        redirectTo: `${env.APP_URL}/api/auth/callback?next=/reset-password`,
      });
      return { delegated: true };
    },
    async completePasswordReset(_token, newPassword, jar) {
      // The recovery link established a session via /api/auth/callback.
      const { error } = await client(jar).auth.updateUser({ password: newPassword });
      if (error) throw badInput("This reset link has expired. Request a new one.");
    },
  };
}
