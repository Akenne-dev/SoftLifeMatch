import { connection } from "next/server";
import { CookieJar } from "@/server/auth/cookies";
import { getDb } from "@/server/db";
import { env } from "@/server/env";

/**
 * HTTP exception #4 — Supabase Auth email links (confirmation, password
 * recovery) land here with a one-time `code`, exchanged for a session cookie.
 * Only used when AUTH_PROVIDER=supabase.
 */
export async function GET(request: Request): Promise<Response> {
  await connection();
  const e = env();
  const url = new URL(request.url);
  const nextParam = url.searchParams.get("next") ?? "/app";
  const next = nextParam.startsWith("/") && !nextParam.startsWith("//") ? nextParam : "/app";
  const code = url.searchParams.get("code");
  if (e.authProvider !== "supabase" || !code) return Response.redirect(new URL("/login", e.APP_URL), 302);

  const { createServerClient } = await import("@supabase/ssr");
  const jar = new CookieJar(request.headers.get("cookie"));
  const supabase = createServerClient(e.NEXT_PUBLIC_SUPABASE_URL as string, e.NEXT_PUBLIC_SUPABASE_ANON_KEY as string, {
    cookies: {
      getAll: () => jar.all(),
      setAll: (cookies) => cookies.forEach((c) => jar.set(c.name, c.value, { path: c.options?.path ?? "/", maxAge: c.options?.maxAge, secure: e.NODE_ENV === "production" })),
    },
  });
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  // Mirror Supabase's confirmation onto the app account.
  const confirmedAt = data?.user?.email_confirmed_at;
  if (!error && data.user && confirmedAt) {
    const db = await getDb();
    await db.asService((q) => q.query(`update public.users set email_verified_at = coalesce(email_verified_at, $2) where id = $1`, [data.user!.id, confirmedAt]));
  }
  const response = new Response(null, { status: 302, headers: { Location: new URL(error ? "/login?error=link" : next, e.APP_URL).toString() } });
  for (const header of jar.setCookieHeaders()) response.headers.append("Set-Cookie", header);
  return response;
}
