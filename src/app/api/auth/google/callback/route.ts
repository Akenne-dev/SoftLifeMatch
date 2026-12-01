import { connection } from "next/server";
import { CookieJar } from "@/server/auth/cookies";
import { ADMIN_RETURN_COOKIE, findGoogleAccount, finishGoogleSignIn, GOOGLE_SIGNUP_COOKIE, OAUTH_COOKIE, sealGoogleSignup } from "@/server/auth/google";
import { createLocalAuthProvider } from "@/server/auth/providers";
import { getDb } from "@/server/db";
import { env } from "@/server/env";
import { reportError } from "@/server/services/observability";

/** HTTP exception — Google sends the browser back here after the person approves. */
export async function GET(request: Request): Promise<Response> {
  await connection();
  const e = env();
  const url = new URL(request.url);
  const jar = new CookieJar(request.headers.get("cookie"));
  const cookie = { httpOnly: true, secure: e.NODE_ENV === "production", sameSite: "lax" as const, path: "/" };

  const forAdmin = Boolean(jar.get(ADMIN_RETURN_COOKIE));
  const failed = `${forAdmin ? "/admin/login" : "/login"}?error=google`;

  const go = (path: string) => {
    jar.delete(OAUTH_COOKIE, cookie);
    jar.delete(ADMIN_RETURN_COOKIE, cookie);
    const response = new Response(null, { status: 302, headers: { Location: new URL(path, e.APP_URL).toString() } });
    for (const header of jar.setCookieHeaders()) response.headers.append("Set-Cookie", header);
    return response;
  };

  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  if (!e.googleConfigured || !code || !state) return go(failed);
  try {
    const profile = await finishGoogleSignIn(e, { code, state, cookie: jar.get(OAUTH_COOKIE) });
    if (!profile) return go(failed);
    const db = await getDb();
    const userId = await findGoogleAccount(db, profile);
    if (!userId) {
      const pending = await sealGoogleSignup(e, profile);
      jar.set(GOOGLE_SIGNUP_COOKIE, pending.cookie, { ...cookie, maxAge: pending.maxAge });
      return go("/signup/google");
    }
    await createLocalAuthProvider(db, e).startSession(userId, jar);
    return go(forAdmin ? "/admin" : "/app");
  } catch (error) {
    reportError(error, { area: "google-auth" });
    return go(failed);
  }
}
