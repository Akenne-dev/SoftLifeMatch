import { connection } from "next/server";
import { CookieJar } from "@/server/auth/cookies";
import { beginGoogleSignIn, OAUTH_COOKIE } from "@/server/auth/google";
import { env } from "@/server/env";

/** HTTP exception — "Continue with Google": sends the browser to Google. */
export async function GET(): Promise<Response> {
  await connection();
  const e = env();
  if (!e.googleConfigured) return Response.redirect(new URL("/login?error=google-unavailable", e.APP_URL), 302);
  const start = await beginGoogleSignIn(e);
  const jar = new CookieJar(null);
  jar.set(OAUTH_COOKIE, start.cookie, { httpOnly: true, secure: e.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: start.maxAge });
  const response = new Response(null, { status: 302, headers: { Location: start.url } });
  for (const header of jar.setCookieHeaders()) response.headers.append("Set-Cookie", header);
  return response;
}
