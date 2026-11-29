import "server-only";
import { randomUUID } from "node:crypto";
import type { AuthProvider } from "@/server/auth/providers";
import { CookieJar } from "@/server/auth/cookies";
import type { Database } from "@/server/db";
import type { ServerEnv } from "@/server/env";
import { AppError, forbidden, unauthenticated } from "./errors";
import { createLoaders, type Loaders } from "./loaders";
import type { ViewerModel } from "./models";
import type { AppPubSub } from "./pubsub";

export interface GraphQLContext {
  db: Database;
  env: ServerEnv;
  auth: AuthProvider;
  pubsub: AppPubSub;
  jar: CookieJar;
  /** Derived from a verified session, never from client input. */
  viewer: ViewerModel | null;
  loaders: Loaders;
  ip: string;
  requestId: string;
}

export interface ContextDeps {
  db: Database;
  env: ServerEnv;
  auth: AuthProvider;
  pubsub: AppPubSub;
}

const VIEWER_SQL = `select id, email, phone, email_verified_at, phone_verified_at, role, status, status_reason,
  suspended_until, is_demo, onboarding_completed_at, deletion_requested_at, created_at, last_active_at
  from public.users where id = $1 and deleted_at is null`;

export async function loadViewer(db: Database, userId: string): Promise<ViewerModel | null> {
  const row = await db.asService(async (q) => {
    const u = await q.one<ViewerModel & { last_active_at: Date | string | null }>(VIEWER_SQL, [userId]);
    if (!u) return null;
    // Timed suspensions lift automatically.
    if (u.status === "SUSPENDED" && u.suspended_until && new Date(u.suspended_until).getTime() < Date.now()) {
      await q.query(`update public.users set status = 'ACTIVE', status_reason = null, suspended_until = null where id = $1`, [userId]);
      u.status = "ACTIVE";
      u.status_reason = null;
      u.suspended_until = null;
    }
    const last = u.last_active_at ? new Date(u.last_active_at).getTime() : 0;
    if (Date.now() - last > 5 * 60_000) {
      await q.query(`update public.users set last_active_at = now() where id = $1`, [userId]);
    }
    return u;
  });
  if (!row) return null;
  const { last_active_at: _ignored, ...viewer } = row;
  void _ignored;
  return viewer;
}

export function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]!.trim();
  return request.headers.get("x-real-ip") ?? "unknown";
}

export async function buildContext(deps: ContextDeps, request: Request): Promise<GraphQLContext> {
  const jar = new CookieJar(request.headers.get("cookie"));
  const identity = await deps.auth.resolveIdentity(jar);
  const viewer = identity ? await loadViewer(deps.db, identity.userId) : null;
  return {
    ...deps,
    jar,
    viewer,
    loaders: createLoaders(deps.db, viewer?.id ?? null),
    ip: clientIp(request),
    requestId: request.headers.get("x-request-id") ?? randomUUID(),
  };
}

/** Signed-in AND active (not suspended/banned/pending deletion). */
export function requireViewer(ctx: GraphQLContext, opts: { allowRestricted?: boolean } = {}): ViewerModel {
  if (!ctx.viewer) throw unauthenticated();
  if (!opts.allowRestricted && ctx.viewer.status !== "ACTIVE") {
    const reason =
      ctx.viewer.status === "SUSPENDED"
        ? "Your account is temporarily suspended."
        : ctx.viewer.status === "BANNED"
          ? "Your account has been banned for breaking our community guidelines."
          : ctx.viewer.status === "PENDING_DELETION"
            ? "Your account is scheduled for deletion. Cancel the deletion in settings to keep using SoftLifeMatch."
            : "Your account is not active.";
    throw new AppError("ACCOUNT_RESTRICTED", reason);
  }
  return ctx.viewer;
}

export function requireRole(ctx: GraphQLContext, role: "MODERATOR" | "ADMIN"): ViewerModel {
  const viewer = requireViewer(ctx);
  const ok = role === "MODERATOR" ? viewer.role === "MODERATOR" || viewer.role === "ADMIN" : viewer.role === "ADMIN";
  if (!ok) throw forbidden("This area is for the SoftLifeMatch trust & safety team.");
  return viewer;
}

export function requireOnboarded(ctx: GraphQLContext): ViewerModel {
  const viewer = requireViewer(ctx);
  if (!viewer.onboarding_completed_at) throw new AppError("FORBIDDEN", "Finish setting up your profile first.", { reason: "ONBOARDING_REQUIRED" });
  return viewer;
}
