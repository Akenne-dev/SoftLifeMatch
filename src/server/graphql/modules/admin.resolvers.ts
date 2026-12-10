import type { Queryable } from "@/server/db";
import { deleteAccountPermanently } from "@/server/services/accounts";
import { audit, notify, publishNotificationsSince } from "@/server/services/activityLog";
import { deleteMedia, mediaUrl } from "@/server/services/storage";
import { categoryLabel, PHOTO_STRIKE_LIMIT } from "@/server/domain/photoStrikes";
import { requireRole, requireViewer, type GraphQLContext } from "../context";
import { badInput, forbidden, guard, notFound } from "../errors";
import type { Resolvers } from "../generated/resolvers-types";
import type { AdminActivityModel, AdminCommunityModel, AdminPhotoModel, AdminReportModel, AdminUserModel } from "../models";
import { assertUuid, clampFirst, decodeCursor, paginate } from "../util";
import { removeCommunity } from "./communities.resolvers";

/**
 * Trust & safety console. Every operation enforces the role on the server
 * (MODERATOR or ADMIN); hiding buttons in the UI is never relied upon.
 * Moderators see masked emails; only admins see contact details, ban users
 * or change roles. All actions are written to moderation_actions + audit_logs.
 */

const USER_SUMMARY_SQL = `select u.id, p.display_name, u.email, u.role, u.status, u.status_reason,
    p.is_photo_verified, u.created_at, u.last_active_at,
    (select count(*)::int from public.reports r where r.target_user_id = u.id) as reports_against,
    (select count(*)::int from public.photo_strikes s where s.user_id = u.id) as photo_strikes
  from public.users u left join public.profiles p on p.user_id = u.id`;

function maskEmail(email: string): string {
  const [local, domain] = email.split("@");
  return `${(local ?? "").slice(0, 1)}***@${domain ?? ""}`;
}

async function userSummary(q: Queryable, id: string | null): Promise<AdminUserModel | null> {
  if (!id) return null;
  return q.one<AdminUserModel>(`${USER_SUMMARY_SQL} where u.id = $1`, [id]);
}

type VerificationRow = { id: string; user_id: string; kind: string; status: string; pose_hint: string | null; evidence_path: string | null; created_at: Date; reviewed_at: Date | null; priority: boolean };

async function verificationItem(ctx: GraphQLContext, r: VerificationRow) {
  const { user, photos } = await ctx.db.asService(async (q) => ({
    user: await userSummary(q, r.user_id),
    photos: await q.query<{ storage_path: string }>(`select storage_path from public.profile_photos where user_id = $1 and deleted_at is null order by position limit 6`, [r.user_id]),
  }));
  const urls = await Promise.all(photos.map((p) => mediaUrl(p.storage_path)));
  return {
    id: r.id,
    user: user!,
    kind: r.kind,
    status: r.status,
    poseHint: r.pose_hint,
    priority: r.priority,
    evidenceUrl: await mediaUrl(r.evidence_path),
    evidenceSeed: r.evidence_path?.startsWith("generated:") ? r.evidence_path.slice(10) : null,
    photoUrls: urls.filter((u): u is string => Boolean(u)),
    createdAt: r.created_at,
    reviewedAt: r.reviewed_at,
  };
}

async function contentPreview(q: Queryable, kind: string, id: string): Promise<string | null> {
  const sql: Record<string, string> = {
    MESSAGE: `select body || coalesce(' (edited; first written as: ' || (metadata->>'originalBody') || ')', '') as t from public.messages where id = $1`,
    COMMUNITY: `select name || ' — ' || description as t from public.communities where id = $1`,
    ACTIVITY: `select title || ' — ' || description as t from public.activities where id = $1`,
    USER: `select coalesce(bio, display_name) as t from public.profiles where user_id = $1`,
    COMPLIMENT: `select body as t from public.compliments where id = $1`,
  };
  const row = sql[kind] ? await q.one<{ t: string | null }>(sql[kind]!, [id]) : null;
  return row?.t ? row.t.slice(0, 280) : null;
}

async function loadReport(ctx: GraphQLContext, id: string): Promise<AdminReportModel> {
  const row = await ctx.db.asService((q) =>
    q.one<AdminReportModel>(
      `select id, reporter_id, target_user_id, target_kind, target_id, reason, details, status, resolution_note, created_at from public.reports where id = $1`,
      [id],
    ),
  );
  if (!row) throw notFound("That report");
  return row;
}

async function removeContent(q: Queryable, kind: string, id: string) {
  if (kind === "COMMUNITY") await removeCommunity(q, id);
  if (kind === "MESSAGE") await q.query(`update public.messages set deleted_at = now(), body = null where id = $1`, [id]);
  if (kind === "ACTIVITY") await q.query(`update public.activities set status = 'REMOVED' where id = $1`, [id]);
  if (kind === "COMPLIMENT") await q.query(`update public.compliments set status = 'HIDDEN' where id = $1`, [id]);
  if (kind === "USER") await q.query(`update public.profile_photos set moderation_status = 'REJECTED' where user_id = $1`, [id]);
}

async function setStatus(ctx: GraphQLContext, userId: string, status: "ACTIVE" | "SUSPENDED" | "BANNED", reason: string, days?: number) {
  const actor = ctx.viewer!;
  if (userId === actor.id) throw badInput("You can't change your own account status.");
  await ctx.db.asService(async (q) => {
    const target = await q.one<{ role: string }>(`select role from public.users where id = $1`, [userId]);
    if (!target) throw notFound("That user");
    if (target.role !== "USER" && actor.role !== "ADMIN") throw forbidden("Only admins can act on staff accounts.");
    await q.query(
      `update public.users set status = $2, status_reason = $3, suspended_until = case when $2 = 'SUSPENDED' then now() + make_interval(days => $4::int) else null end where id = $1`,
      [userId, status, reason, days ?? 0],
    );
    // A banned address can never open another account.
    if (status === "BANNED") {
      await q.query(
        `insert into public.banned_emails (email, reason) select lower(email), $2 from public.users where id = $1
         on conflict (email) do update set reason = excluded.reason, banned_at = now()`,
        [userId, reason],
      );
    } else if (status === "ACTIVE") {
      await q.query(`delete from public.banned_emails where email = (select lower(email) from public.users where id = $1)`, [userId]);
    }
    if (status !== "ACTIVE") await q.query(`update public.user_preferences set discoverable = false where user_id = $1`, [userId]);
    const action = status === "ACTIVE" ? "RESTORE" : status === "SUSPENDED" ? "SUSPEND" : "BAN";
    await q.query(`insert into public.moderation_actions (moderator_id, target_user_id, action, reason, metadata) values ($1, $2, $3, $4, $5::jsonb)`, [
      actor.id,
      userId,
      action,
      reason,
      JSON.stringify(days ? { days } : {}),
    ]);
    await audit(q, { actorId: actor.id, action: `moderation.${action.toLowerCase()}`, targetType: "user", targetId: userId, metadata: { reason, days }, ip: ctx.ip });
  });
}

function requireReason(reason: string): string {
  const why = reason.trim().slice(0, 300);
  if (why.length < 3) throw badInput("Add a reason.");
  return why;
}

export const adminResolvers: Resolvers = {
  AdminUserSummary: {
    displayName: (u) => u.display_name ?? "Unknown",
    email: (u, _a, ctx) => (ctx.viewer?.role === "ADMIN" ? u.email : maskEmail(u.email)),
    statusReason: (u) => u.status_reason,
    photoVerified: (u) => Boolean(u.is_photo_verified),
    reportsAgainst: (u) => u.reports_against,
    createdAt: (u) => u.created_at,
    lastActiveAt: (u) => u.last_active_at,
    photoStrikes: (u) => u.photo_strikes ?? 0,
  },

  AdminReport: {
    targetKind: (r) => r.target_kind,
    targetId: (r) => r.target_id,
    resolutionNote: (r) => r.resolution_note,
    createdAt: (r) => r.created_at,
    reporter: (r, _a, ctx) => ctx.db.asService((q) => userSummary(q, r.reporter_id)),
    targetUser: (r, _a, ctx) => ctx.db.asService((q) => userSummary(q, r.target_user_id)),
    contentPreview: (r, _a, ctx) => ctx.db.asService((q) => contentPreview(q, r.target_kind, r.target_id)),
    priorReportsAgainstTarget: async (r, _a, ctx) =>
      r.target_user_id
        ? ((await ctx.db.asService((q) => q.one<{ n: number }>(`select count(*)::int as n from public.reports where target_user_id = $1 and id <> $2`, [r.target_user_id, r.id])))?.n ?? 0)
        : 0,
  },

  AdminActivity: {
    startsAt: (a) => a.starts_at,
    participantCount: (a) => a.participant_count,
    host: (a, _x, ctx) => ctx.db.asService((q) => userSummary(q, a.host_id)),
  },

  AdminCommunity: {
    memberCount: (c) => c.member_count,
    createdAt: (c) => c.created_at,
    creator: (c, _x, ctx) => ctx.db.asService((q) => userSummary(q, c.created_by)),
  },

  AdminPhoto: {
    url: (p) => mediaUrl(p.storage_path),
    createdAt: (p) => p.created_at,
    user: async (p, _x, ctx) => (await ctx.db.asService((q) => userSummary(q, p.user_id)))!,
  },

  Query: {
    adminActivities: (_p, _a, ctx) =>
      guard(async () => {
        requireRole(ctx, "MODERATOR");
        return ctx.db.asService((q) =>
          q.query<AdminActivityModel>(
            `select a.id, a.title, a.description, a.city, a.status, a.starts_at, a.host_id,
                    (select count(*)::int from public.activity_participants p where p.activity_id = a.id and p.left_at is null) as participant_count
             from public.activities a order by a.created_at desc limit 100`,
          ),
        );
      }),

    adminCommunities: (_p, _a, ctx) =>
      guard(async () => {
        requireRole(ctx, "MODERATOR");
        return ctx.db.asService((q) =>
          q.query<AdminCommunityModel>(
            `select c.id, c.name, c.description, c.city, c.created_by, c.created_at,
                    (select count(*)::int from public.community_members m where m.community_id = c.id) as member_count
             from public.communities c order by c.created_at desc limit 100`,
          ),
        );
      }),

    adminPhotos: (_p, _a, ctx) =>
      guard(async () => {
        requireRole(ctx, "MODERATOR");
        return ctx.db.asService((q) =>
          q.query<AdminPhotoModel>(
            `select id, user_id, storage_path, created_at from public.profile_photos
             where deleted_at is null and moderation_status <> 'REJECTED' order by created_at desc limit 60`,
          ),
        );
      }),

    adminPhotoAlbums: (_p, _a, ctx) =>
      guard(async () => {
        requireRole(ctx, "MODERATOR");
        const rows = await ctx.db.asService((q) =>
          q.query<AdminPhotoModel>(
            `select id, user_id, storage_path, created_at from public.profile_photos
             where deleted_at is null and moderation_status <> 'REJECTED' order by created_at desc limit 600`,
          ),
        );
        const byUser = new Map<string, AdminPhotoModel[]>();
        for (const row of rows) byUser.set(row.user_id, [...(byUser.get(row.user_id) ?? []), row]);
        const ids = [...byUser.keys()].slice(0, 100);
        const strikes = await ctx.db.asService((q) =>
          q.query<{ user_id: string; n: number }>(`select user_id, count(*)::int as n from public.photo_strikes where user_id = any($1::uuid[]) group by user_id`, [ids]),
        );
        return Promise.all(
          ids.map(async (id) => ({
            user: (await ctx.db.asService((q) => userSummary(q, id)))!,
            strikes: strikes.find((x) => x.user_id === id)?.n ?? 0,
            photos: [...byUser.get(id)!].reverse(),
          })),
        );
      }),

    adminAttention: (_p, _a, ctx) =>
      guard(async () => {
        requireRole(ctx, "MODERATOR");
        const row = await ctx.db.asService((q) =>
          q.one<{ verifications: number; reports: number }>(
            `select (select count(*)::int from public.verification_records where kind = 'PHOTO' and status = 'PENDING' and evidence_path is not null) as verifications,
                    (select count(*)::int from public.reports where status in ('OPEN', 'IN_REVIEW')) as reports`,
          ),
        );
        return { pendingVerifications: row?.verifications ?? 0, openReports: row?.reports ?? 0 };
      }),

    myPhotoStrikes: (_p, _a, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx, { allowRestricted: true });
        const rows = await ctx.db.asService((q) =>
          q.query<{ id: string; category: string; note: string | null; created_at: Date }>(
            `select id, category, note, created_at from public.photo_strikes where user_id = $1 order by created_at`,
            [viewer.id],
          ),
        );
        return {
          count: rows.length,
          limit: PHOTO_STRIKE_LIMIT,
          items: rows.map((r) => ({ id: r.id, label: categoryLabel(r.category), note: r.note, createdAt: r.created_at })),
        };
      }),

    adminStats: (_p, _a, ctx) =>
      guard(async () => {
        requireRole(ctx, "MODERATOR");
        return ctx.db.asService(async (q) => {
          const s = await q.one<Record<string, number>>(
            `select
               (select count(*)::int from public.users where deleted_at is null and role = 'USER') as total_users,
               (select count(*)::int from public.users where last_active_at > now() - interval '7 days' and role = 'USER') as active_users,
               (select count(*)::int from public.users where created_at > now() - interval '7 days' and role = 'USER') as new_users,
               (select count(*)::int from public.profiles where is_photo_verified) as verified,
               (select count(*)::int from public.verification_records where kind = 'PHOTO' and status = 'PENDING' and evidence_path is not null) as pending_verifications,
               (select count(*)::int from public.reports where status in ('OPEN', 'IN_REVIEW')) as open_reports,
               (select count(*)::int from public.reports where status in ('OPEN', 'IN_REVIEW') and target_kind = 'ACTIVITY') as activity_reports,
               (select count(*)::int from public.users where status = 'SUSPENDED') as suspended,
               (select count(*)::int from public.users where status = 'BANNED') as banned,
               (select count(*)::int from public.gift_transactions where created_at > now() - interval '7 days') as gifts,
               (select count(*)::int from public.subscriptions where status = 'ACTIVE') as subs,
               (select count(*)::int from public.matches where created_at > now() - interval '7 days') as matches,
               (select count(*)::int from public.messages where created_at > now() - interval '7 days' and kind <> 'SYSTEM') as messages`,
          );
          const days = await q.query<{ date: string; count: number }>(
            `select to_char(d, 'YYYY-MM-DD') as date, (select count(*)::int from public.users u where u.created_at::date = d::date and u.role = 'USER') as count
             from generate_series(current_date - 13, current_date, interval '1 day') d order by d`,
          );
          return {
            totalUsers: s!.total_users!,
            activeUsers7d: s!.active_users!,
            newUsers7d: s!.new_users!,
            photoVerifiedUsers: s!.verified!,
            pendingVerifications: s!.pending_verifications!,
            openReports: s!.open_reports!,
            openActivityReports: s!.activity_reports!,
            suspendedUsers: s!.suspended!,
            bannedUsers: s!.banned!,
            giftsSent7d: s!.gifts!,
            activeSubscriptions: s!.subs!,
            matches7d: s!.matches!,
            messages7d: s!.messages!,
            signupsByDay: days,
          };
        });
      }),

    moderationQueue: (_p, { status, first, after }, ctx) =>
      guard(async () => {
        requireRole(ctx, "MODERATOR");
        const n = clampFirst(first, 20);
        const cursor = decodeCursor(after);
        const rows = await ctx.db.asService((q) =>
          q.query<AdminReportModel & { created_at: Date }>(
            `select id, reporter_id, target_user_id, target_kind, target_id, reason, details, status, resolution_note, created_at
             from public.reports where status = $1 and ($2::timestamptz is null or (created_at, id) < ($2::timestamptz, $3::uuid))
             order by created_at desc, id desc limit $4`,
            [status ?? "OPEN", cursor?.createdAt ?? null, cursor?.id ?? null, n + 1],
          ),
        );
        return paginate(rows, n);
      }),

    adminUsers: (_p, { search, status, first, after }, ctx) =>
      guard(async () => {
        const viewer = requireRole(ctx, "MODERATOR");
        const n = clampFirst(first, 25);
        const cursor = decodeCursor(after);
        const term = search?.trim() ? `%${search.trim().toLowerCase()}%` : null;
        const rows = await ctx.db.asService((q) =>
          q.query<AdminUserModel & { created_at: Date }>(
            `${USER_SUMMARY_SQL}
             where u.deleted_at is null
               and ($1::text is null or lower(p.display_name) like $1 or ($2 and lower(u.email) like $1))
               and ($3::text is null or u.status = $3)
               and ($4::timestamptz is null or (u.created_at, u.id) < ($4::timestamptz, $5::uuid))
             order by u.created_at desc, u.id desc limit $6`,
            [term, viewer.role === "ADMIN", status ?? null, cursor?.createdAt ?? null, cursor?.id ?? null, n + 1],
          ),
        );
        return paginate(rows, n);
      }),

    auditLogs: (_p, { first, after }, ctx) =>
      guard(async () => {
        requireRole(ctx, "ADMIN");
        const n = clampFirst(first, 30, 100);
        const cursor = decodeCursor(after);
        const rows = await ctx.db.asService((q) =>
          q.query<{ id: string; action: string; actor_id: string | null; target_type: string | null; target_id: string | null; metadata: unknown; created_at: Date }>(
            `select id, action, actor_id, target_type, target_id, metadata, created_at from public.audit_logs
             where ($1::timestamptz is null or (created_at, id) < ($1::timestamptz, $2::uuid)) order by created_at desc, id desc limit $3`,
            [cursor?.createdAt ?? null, cursor?.id ?? null, n + 1],
          ),
        );
        const page = paginate(rows, n);
        return {
          pageInfo: page.pageInfo,
          nodes: await Promise.all(
            page.nodes.map(async (r) => ({
              id: r.id,
              action: r.action,
              actor: await ctx.db.asService((q) => userSummary(q, r.actor_id)),
              targetType: r.target_type,
              targetId: r.target_id,
              metadata: JSON.stringify(r.metadata),
              createdAt: r.created_at,
            })),
          ),
        };
      }),

    verificationQueue: (_p, _a, ctx) =>
      guard(async () => {
        requireRole(ctx, "MODERATOR");
        const rows = await ctx.db.asService((q) =>
          q.query<VerificationRow>(
            `select v.id, v.user_id, v.kind, v.status, v.pose_hint, v.evidence_path, v.created_at, v.reviewed_at,
                    exists (select 1 from public.subscriptions s join public.subscription_plans p on p.id = s.plan_id
                            where s.user_id = v.user_id and s.status = 'ACTIVE' and p.code = 'PREMIUM' and (s.current_period_end is null or s.current_period_end > now())) as priority
             from public.verification_records v
             where v.kind = 'PHOTO' and v.status = 'PENDING' and v.evidence_path is not null order by priority desc, v.created_at`,
          ),
        );
        return Promise.all(rows.map((r) => verificationItem(ctx, r)));
      }),

    verifiedMembers: (_p, _a, ctx) =>
      guard(async () => {
        requireRole(ctx, "MODERATOR");
        const rows = await ctx.db.asService((q) =>
          q.query<VerificationRow>(
            `select * from (
               select distinct on (v.user_id) v.id, v.user_id, v.kind, v.status, v.pose_hint, v.evidence_path, v.created_at, v.reviewed_at, false as priority
               from public.verification_records v
               join public.profiles p on p.user_id = v.user_id and p.is_photo_verified
               join public.users u on u.id = v.user_id and u.deleted_at is null
               where v.kind = 'PHOTO' and v.status = 'APPROVED'
               order by v.user_id, v.reviewed_at desc nulls last
             ) latest order by reviewed_at desc nulls last limit 100`,
          ),
        );
        return Promise.all(rows.map((r) => verificationItem(ctx, r)));
      }),

    adminGiftOverview: (_p, _a, ctx) =>
      guard(async () => {
        requireRole(ctx, "ADMIN");
        const { totals, top } = await ctx.db.asService(async (q) => ({
          totals: await q.one<{ total: number; week: number }>(
            `select count(*)::int as total, count(*) filter (where created_at > now() - interval '7 days')::int as week from public.gift_transactions`,
          ),
          top: await q.query<{ gift_id: string; n: number }>(`select gift_id, count(*)::int as n from public.gift_transactions group by gift_id order by n desc limit 5`),
        }));
        // Loaders open their own transaction, so they run after the one above has finished.
        const topGifts = [];
        for (const t of top) {
          const gift = await ctx.loaders.gift.load(t.gift_id);
          if (gift) topGifts.push({ gift, count: t.n });
        }
        return { totalSent: totals?.total ?? 0, sent7d: totals?.week ?? 0, topGifts };
      }),

    adminSubscriptionOverview: (_p, _a, ctx) =>
      guard(async () => {
        requireRole(ctx, "ADMIN");
        return ctx.db.asService(async (q) => {
          const byPlan = await q.query<{ plan: string; count: number }>(
            `select p.name as plan, count(s.id)::int as count from public.subscription_plans p
             left join public.subscriptions s on s.plan_id = p.id and s.status = 'ACTIVE' where p.price_kobo > 0 group by p.name, p.position order by p.position`,
          );
          const payments = await q.one<{ n: number; total: number }>(
            `select count(*)::int as n, coalesce(sum(amount_kobo), 0)::int as total from public.payments where status = 'SUCCEEDED' and verified_at > now() - interval '30 days'`,
          );
          return { activeByPlan: byPlan, paymentsSucceeded30d: payments?.n ?? 0, revenueKobo30d: payments?.total ?? 0, paymentsConfigured: ctx.env.paymentsConfigured };
        });
      }),
  },

  Mutation: {
    adminRemoveActivity: (_p, { activityId, reason }, ctx) =>
      guard(async () => {
        const actor = requireRole(ctx, "MODERATOR");
        const id = assertUuid(activityId, "activity id");
        const why = requireReason(reason);
        const since = new Date(Date.now() - 1000);
        const hostId = await ctx.db.asService(async (q) => {
          const a = await q.one<{ host_id: string; title: string }>(`update public.activities set status = 'REMOVED' where id = $1 returning host_id, title`, [id]);
          if (!a) throw notFound("That activity");
          await notify(q, { userId: a.host_id, kind: "MODERATION_WARNING", title: `Your activity “${a.title}” was removed`, body: why, link: "/community-guidelines" });
          await audit(q, { actorId: actor.id, action: "moderation.activity_removed", targetType: "activity", targetId: id, metadata: { reason: why }, ip: ctx.ip });
          return a.host_id;
        });
        await publishNotificationsSince(ctx.db, ctx.pubsub, [hostId], since);
        return true;
      }),

    adminDeleteCommunity: (_p, { communityId, reason }, ctx) =>
      guard(async () => {
        const actor = requireRole(ctx, "MODERATOR");
        const id = assertUuid(communityId, "community id");
        const why = requireReason(reason);
        await ctx.db.asService(async (q) => {
          if (!(await q.one(`select 1 from public.communities where id = $1`, [id]))) throw notFound("That community");
          await removeCommunity(q, id);
          await audit(q, { actorId: actor.id, action: "moderation.community_deleted", targetType: "community", targetId: id, metadata: { reason: why }, ip: ctx.ip });
        });
        return true;
      }),

    adminRemovePhoto: (_p, { photoId, category, note, countsAsStrike }, ctx) =>
      guard(async () => {
        const actor = requireRole(ctx, "MODERATOR");
        const id = assertUuid(photoId, "photo id");
        const extra = (note ?? "").trim().slice(0, 300);
        if (category === "OTHER" && extra.length < 3) throw badInput("Say what was wrong with the photo.");
        const label = categoryLabel(category);
        const why = extra ? `${label}: ${extra}` : label;
        const since = new Date(Date.now() - 1000);
        const done = await ctx.db.asService(async (q) => {
          const p = await q.one<{ user_id: string; storage_path: string }>(
            `update public.profile_photos set moderation_status = 'REJECTED', deleted_at = now() where id = $1 and deleted_at is null returning user_id, storage_path`,
            [id],
          );
          if (!p) throw notFound("That photo");
          const owner = await q.one<{ role: string }>(`select role from public.users where id = $1`, [p.user_id]);
          const strike = countsAsStrike && owner?.role === "USER";
          if (strike) await q.query(`insert into public.photo_strikes (user_id, moderator_id, category, note) values ($1, $2, $3, $4)`, [p.user_id, actor.id, category, extra || null]);
          const strikes = (await q.one<{ n: number }>(`select count(*)::int as n from public.photo_strikes where user_id = $1`, [p.user_id]))!.n;
          const banned = strike && strikes >= PHOTO_STRIKE_LIMIT;
          await q.query(`insert into public.moderation_actions (moderator_id, target_user_id, action, reason, metadata) values ($1, $2, 'REMOVE_CONTENT', $3, $4::jsonb)`, [
            actor.id,
            p.user_id,
            why,
            JSON.stringify({ category, strike }),
          ]);
          const left = PHOTO_STRIKE_LIMIT - strikes;
          await notify(q, {
            userId: p.user_id,
            kind: "MODERATION_WARNING",
            title: banned ? "Your account has been banned" : strike ? `Photo removed: strike ${strikes} of ${PHOTO_STRIKE_LIMIT}` : "One of your photos was removed",
            body: banned
              ? `${why}. That was your third photo strike, so your account has been banned.`
              : strike
                ? `${why}. ${left === 1 ? "One more strike and your account will be banned." : `${left} more strikes and your account will be banned.`}`
                : `${why}. This one doesn't count as a strike. Please upload a better photo.`,
            link: banned ? "/community-guidelines" : "/app/profile",
          });
          await audit(q, { actorId: actor.id, action: "moderation.photo_removed", targetType: "photo", targetId: id, metadata: { category, note: extra, strike, strikes }, ip: ctx.ip });
          return { p, strikes, banned };
        });
        await deleteMedia([done.p.storage_path]);
        if (done.banned) await setStatus(ctx, done.p.user_id, "BANNED", `Three photo strikes. Last: ${why}`);
        await publishNotificationsSince(ctx.db, ctx.pubsub, [done.p.user_id], since);
        return { strikes: done.strikes, strikeLimit: PHOTO_STRIKE_LIMIT, banned: done.banned };
      }),

    adminDeleteUser: (_p, { userId, reason }, ctx) =>
      guard(async () => {
        const actor = requireRole(ctx, "ADMIN");
        const id = assertUuid(userId, "user id");
        const why = requireReason(reason);
        if (id === actor.id) throw badInput("Delete your own account from Settings.");
        if (!(await ctx.db.asService((q) => q.one(`select 1 from public.users where id = $1`, [id])))) throw notFound("That user");
        await ctx.db.asService((q) => audit(q, { actorId: actor.id, action: "admin.account_delete_requested", targetType: "user", targetId: id, metadata: { reason: why }, ip: ctx.ip }));
        await deleteAccountPermanently(ctx.db, ctx.auth, id, { actorId: actor.id, ip: ctx.ip });
        return true;
      }),

    adminSendAnnouncement: (_p, { title, body }, ctx) =>
      guard(async () => {
        const actor = requireRole(ctx, "ADMIN");
        const heading = title.trim();
        const text = body.trim();
        if (heading.length < 3 || heading.length > 80) throw badInput("Give the announcement a title of 3 to 80 characters.");
        if (text.length < 3 || text.length > 500) throw badInput("Write a message of 3 to 500 characters.");
        const since = new Date(Date.now() - 1000);
        const ids = await ctx.db.asService(async (q) => {
          const rows = await q.query<{ user_id: string }>(
            `insert into public.notifications (user_id, kind, title, body, link)
             select id, 'ANNOUNCEMENT', $1, $2, '/app/notifications' from public.users where status = 'ACTIVE' and deleted_at is null returning user_id`,
            [heading, text],
          );
          await audit(q, { actorId: actor.id, action: "admin.announcement_sent", metadata: { title: heading, recipients: rows.length }, ip: ctx.ip });
          return rows.map((r) => r.user_id);
        });
        await publishNotificationsSince(ctx.db, ctx.pubsub, ids, since);
        return ids.length;
      }),

    reviewReport: (_p, { reportId, decision, note, suspendDays }, ctx) =>
      guard(async () => {
        const actor = requireRole(ctx, "MODERATOR");
        const why = note.trim();
        if (why.length < 3) throw badInput("Add a short note explaining the decision.");
        if (decision === "BAN" && actor.role !== "ADMIN") throw forbidden("Only admins can ban accounts. Suspend and escalate instead.");
        const report = await loadReport(ctx, assertUuid(reportId, "report id"));
        if (report.status === "ACTIONED" || report.status === "DISMISSED") throw badInput("This report has already been resolved.");
        if (decision === "SUSPEND" || decision === "BAN") {
          if (!report.target_user_id) throw badInput("This report isn't linked to an account.");
          const days = Math.min(Math.max(suspendDays ?? 7, 1), actor.role === "ADMIN" ? 365 : 30);
          await setStatus(ctx, report.target_user_id, decision === "BAN" ? "BANNED" : "SUSPENDED", why, decision === "SUSPEND" ? days : undefined);
        }
        await ctx.db.asService(async (q) => {
          if (decision !== "DISMISS") await removeContent(q, report.target_kind, report.target_id);
          if (decision === "WARN" && report.target_user_id) {
            await notify(q, { userId: report.target_user_id, kind: "MODERATION_WARNING", title: "A note from SoftLifeMatch trust & safety", body: why, link: "/community-guidelines" });
          }
          const status = decision === "DISMISS" ? "DISMISSED" : "ACTIONED";
          // Resolve every open report about the same item together.
          await q.query(
            `update public.reports set status = $3, resolution_note = $4, resolved_at = now(), assigned_to = $5
             where (id = $1 or (target_kind = $2 and target_id = $6)) and status in ('OPEN', 'IN_REVIEW')`,
            [report.id, report.target_kind, status, why, actor.id, report.target_id],
          );
          await q.query(`insert into public.moderation_actions (moderator_id, target_user_id, report_id, action, reason) values ($1, $2, $3, $4, $5)`, [
            actor.id,
            report.target_user_id,
            report.id,
            decision === "DISMISS" ? "DISMISS_REPORT" : decision === "REMOVE_CONTENT" ? "REMOVE_CONTENT" : decision,
            why,
          ]);
          await audit(q, { actorId: actor.id, action: "moderation.report_reviewed", targetType: "report", targetId: report.id, metadata: { decision }, ip: ctx.ip });
        });
        return loadReport(ctx, report.id);
      }),

    suspendUser: (_p, { userId, days, reason }, ctx) =>
      guard(async () => {
        const actor = requireRole(ctx, "MODERATOR");
        const id = assertUuid(userId, "user id");
        if (reason.trim().length < 3) throw badInput("Add a reason.");
        await setStatus(ctx, id, "SUSPENDED", reason.trim(), Math.min(Math.max(days, 1), actor.role === "ADMIN" ? 365 : 30));
        return (await ctx.db.asService((q) => userSummary(q, id)))!;
      }),

    banUser: (_p, { userId, reason }, ctx) =>
      guard(async () => {
        requireRole(ctx, "ADMIN");
        const id = assertUuid(userId, "user id");
        if (reason.trim().length < 3) throw badInput("Add a reason.");
        await setStatus(ctx, id, "BANNED", reason.trim());
        return (await ctx.db.asService((q) => userSummary(q, id)))!;
      }),

    restoreUser: (_p, { userId, reason }, ctx) =>
      guard(async () => {
        requireRole(ctx, "MODERATOR");
        const id = assertUuid(userId, "user id");
        if (reason.trim().length < 3) throw badInput("Add a reason.");
        await setStatus(ctx, id, "ACTIVE", reason.trim());
        return (await ctx.db.asService((q) => userSummary(q, id)))!;
      }),

    reviewVerification: (_p, { recordId, approve, note }, ctx) =>
      guard(async () => {
        const actor = requireRole(ctx, "MODERATOR");
        const id = assertUuid(recordId, "verification id");
        const record = await ctx.db.asService(async (q) => {
          const r = await q.one<{ id: string; user_id: string; status: string; kind: string; pose_hint: string | null; evidence_path: string | null; created_at: Date }>(
            `select id, user_id, status, kind, pose_hint, evidence_path, created_at from public.verification_records where id = $1 for update`,
            [id],
          );
          if (!r || r.kind !== "PHOTO") throw notFound("That verification");
          if (r.status !== "PENDING") throw badInput("This verification has already been reviewed.");
          await q.query(`update public.verification_records set status = $2, reviewed_by = $3, reviewed_at = now(), review_note = $4 where id = $1`, [
            id,
            approve ? "APPROVED" : "REJECTED",
            actor.id,
            note.trim().slice(0, 300) || null,
          ]);
          if (approve) await q.query(`update public.profiles set is_photo_verified = true, photo_verified_at = now() where user_id = $1`, [r.user_id]);
          await q.query(`insert into public.moderation_actions (moderator_id, target_user_id, action, reason) values ($1, $2, $3, $4)`, [
            actor.id,
            r.user_id,
            approve ? "APPROVE_VERIFICATION" : "REJECT_VERIFICATION",
            note.trim() || (approve ? "Approved" : "Rejected"),
          ]);
          await notify(q, {
            userId: r.user_id,
            kind: "VERIFICATION",
            title: approve ? "You're photo verified" : "Photo verification wasn't approved",
            body: approve ? "Your verified badge is now visible on your profile." : note.trim() || "Please try again with a clear photo matching the pose.",
            link: "/app/profile",
          });
          await audit(q, { actorId: actor.id, action: "verification.reviewed", targetType: "user", targetId: r.user_id, metadata: { approve } });
          return r;
        });
        return verificationItem(ctx, { ...record, status: approve ? "APPROVED" : "REJECTED", reviewed_at: new Date(), priority: false });
      }),

    setUserRole: (_p, { userId, role, reason }, ctx) =>
      guard(async () => {
        const actor = requireRole(ctx, "ADMIN");
        const id = assertUuid(userId, "user id");
        if (id === actor.id) throw badInput("You can't change your own role.");
        if (reason.trim().length < 3) throw badInput("Add a reason.");
        await ctx.db.asService(async (q) => {
          const updated = await q.query(`update public.users set role = $2 where id = $1 returning id`, [id, role]);
          if (updated.length === 0) throw notFound("That user");
          await audit(q, { actorId: actor.id, action: "admin.role_changed", targetType: "user", targetId: id, metadata: { role, reason: reason.trim() }, ip: ctx.ip });
        });
        return (await ctx.db.asService((q) => userSummary(q, id)))!;
      }),
  },
};
