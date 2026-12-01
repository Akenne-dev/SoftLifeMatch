import { connection } from "next/server";
import { CookieJar } from "@/server/auth/cookies";
import { ADMIN_RETURN_COOKIE, beginGoogleSignIn, OAUTH_COOKIE } from "@/server/auth/google";
import { env } from "@/server/env";

/** HTTP exception — "Continue with Google": sends the browser to Google. */
export async function GET(request: Request): Promise<Response> {
  await connection();
  const e = env();
  const forAdmin = new URL(request.url).searchParams.get("to") === "admin";
  if (!e.googleConfigured) return Response.redirect(new URL(`${forAdmin ? "/admin/login" : "/login"}?error=google-unavailable`, e.APP_URL), 302);
  const start = await beginGoogleSignIn(e);
  const jar = new CookieJar(null);
  jar.set(OAUTH_COOKIE, start.cookie, { httpOnly: true, secure: e.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: start.maxAge });
  const cookie = { httpOnly: true, secure: e.NODE_ENV === "production", sameSite: "lax" as const, path: "/" };
  if (forAdmin) jar.set(ADMIN_RETURN_COOKIE, "1", { ...cookie, maxAge: start.maxAge });
  else jar.delete(ADMIN_RETURN_COOKIE, cookie);
  const response = new Response(null, { status: 302, headers: { Location: start.url } });
  for (const header of jar.setCookieHeaders()) response.headers.append("Set-Cookie", header);
  return response;
}
