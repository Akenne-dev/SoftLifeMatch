import { jwtVerify } from "jose";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Edge of the app: redirects signed-out visitors away from /app, /admin and
 * /onboarding, and signed-in members away from /login and /signup.
 *
 * This is a UX convenience only. Every GraphQL resolver independently derives
 * and checks the viewer, and the database enforces Row Level Security.
 */
const SESSION_COOKIE = "slm_session";
const DEV_ONLY_SESSION_SECRET = "dev-only-insecure-session-secret-change-me-0123456789";

async function hasSession(request: NextRequest): Promise<boolean> {
  const supabaseMode = process.env.AUTH_PROVIDER === "supabase" || Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY && process.env.NEXT_PUBLIC_SUPABASE_URL);
  if (supabaseMode) {
    return request.cookies.getAll().some((c) => c.name.startsWith("sb-") && c.name.includes("auth-token"));
  }
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  if (!token) return false;
  try {
    const secret = process.env.SESSION_SECRET || DEV_ONLY_SESSION_SECRET;
    await jwtVerify(token, new TextEncoder().encode(secret), { issuer: "softlifematch", audience: "softlifematch-web", algorithms: ["HS256"] });
    return true;
  } catch {
    return false;
  }
}

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const signedIn = await hasSession(request);
  const protectedArea = pathname.startsWith("/app") || pathname.startsWith("/admin") || pathname.startsWith("/onboarding");

  // Staff have their own sign-in page, which has to stay open to everyone.
  if (protectedArea && !signedIn && pathname !== "/admin/login") {
    const url = request.nextUrl.clone();
    url.pathname = pathname.startsWith("/admin") ? "/admin/login" : "/login";
    url.search = `?next=${encodeURIComponent(pathname + search)}`;
    return NextResponse.redirect(url);
  }
  if ((pathname === "/login" || pathname === "/signup") && signedIn) {
    const url = request.nextUrl.clone();
    url.pathname = "/app";
    url.search = "";
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: [
    "/app/:path*",
    "/admin/:path*",
    "/onboarding/:path*",
    // Skip background prefetches: redirecting a segment prefetch to another route 404s.
    { source: "/login", missing: [{ type: "header", key: "next-router-prefetch" }] },
    { source: "/signup", missing: [{ type: "header", key: "next-router-prefetch" }] },
  ],
};
