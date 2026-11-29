import { checkinSchema, reportInputSchema } from "@/lib/validation";
import { screenText } from "@/server/domain/moderation";
import type { Database } from "@/server/db";
import { audit, notify, publishNotificationsSince } from "@/server/services/activityLog";
import { emailTemplates, sendEmail } from "@/server/services/email";
import { avatarSeedFor } from "@/server/services/storage";
import { loadViewer, requireOnboarded, requireViewer, type GraphQLContext } from "../context";
import { AppError, badInput, fromDatabaseError, guard, notFound } from "../errors";
import type { PrivacySettingsInput, ReportReason, ReportTargetKind, Resolvers } from "../generated/resolvers-types";
import { enforce } from "../rateLimit";
import { assertUuid, parseInput } from "../util";
import { mapPrivacy, PRIVACY_COLUMNS } from "./shared";

type ReportRow = { id: string; target_kind: ReportTargetKind; target_id: string; reason: ReportReason; status: "OPEN" | "IN_REVIEW" | "ACTIONED" | "DISMISSED"; created_at: Date };

function mapReport(r: ReportRow) {
  return { id: r.id, targetKind: r.target_kind, targetId: r.target_id, reason: r.reason, status: r.status, createdAt: r.created_at };
}

export const SAFETY_TIPS = [
  "Keep conversations on SoftLifeMatch until you trust someone.",
  "Never send money, airtime, gift cards or bank details to someone you haven't met.",
  "Meet in busy public places for the first few times, and arrange your own transport.",
  "Tell a friend your plans, or schedule a safety check-in before you go.",
  "Video call before meeting if you're unsure someone is who they say they are.",
  "If something feels off, leave. You can block and report at any time, and the other person isn't told who reported them.",
  "In an emergency, contact local emergency services first (112 in Nigeria).",
];

export async function createReport(
  ctx: GraphQLContext,
  input: { targetKind: ReportTargetKind; targetId: string; targetUserId: string | null; reason: ReportReason; details?: string | null },
) {
  const viewer = requireViewer(ctx);
  enforce("report", viewer.id);
  const v = parseInput(reportInputSchema, { reason: input.reason, details: input.details ?? null });
  if (input.targetUserId === viewer.id) throw badInput("You can't report yourself.");
  try {
    const row = await ctx.db.asUser(viewer.id, (q) =>
      q.one<ReportRow>(
        `insert into public.reports (reporter_id, target_user_id, target_kind, target_id, reason, details)
         values ($1, $2, $3, $4, $5, $6) returning id, target_kind, target_id, reason, status, created_at`,
        [viewer.id, input.targetUserId, input.targetKind, input.targetId, v.reason, v.details ?? null],
      ),
    );
    await ctx.db.asService((q) => audit(q, { actorId: viewer.id, action: "safety.report_created", targetType: input.targetKind, targetId: input.targetId, metadata: { reason: v.reason } }));
    return mapReport(row!);
  } catch (error) {
    if (fromDatabaseError(error)?.extensions.code === "CONFLICT") {
      const existing = await ctx.db.asUser(viewer.id, (q) =>
        q.one<ReportRow>(
          `select id, target_kind, target_id, reason, status, created_at from public.reports
           where reporter_id = $1 and target_kind = $2 and target_id = $3 and status in ('OPEN', 'IN_REVIEW') limit 1`,
          [viewer.id, input.targetKind, input.targetId],
        ),
      );
      if (existing) return mapReport(existing);
    }
    throw error;
  }
}

/** Marks overdue check-ins as missed and alerts the user (and trusted contact when email is configured). */
export async function processMissedCheckins(db: Database, onlyUserId?: string): Promise<number> {
  const due = await db.asService((q) =>
    q.query<{ id: string; user_id: string; label: string; trusted_contact_name: string | null; trusted_contact_email: string | null; display_name: string }>(
      `update public.safety_checkins c set status = 'MISSED'
       from public.profiles p
       where p.user_id = c.user_id and c.status = 'SCHEDULED' and c.check_in_at < now() - interval '30 minutes'
         and ($1::uuid is null or c.user_id = $1)
       returning c.id, c.user_id, c.label, c.trusted_contact_name, c.trusted_contact_email, p.display_name`,
      [onlyUserId ?? null],
    ),
  );
  for (const c of due) {
    await db.asService((q) =>
      notify(q, { userId: c.user_id, kind: "SAFETY_CHECKIN_MISSED", title: "Are you okay?", body: `You missed your check-in for “${c.label}”. Tap to confirm you're safe.`, link: "/app/settings/safety" }),
    );
    if (c.trusted_contact_email) {
      const t = emailTemplates.safetyCheckinMissed(c.trusted_contact_name ?? "there", c.display_name, c.label);
      await sendEmail(c.trusted_contact_email, t.subject, t.html, t.text);
    }
  }
  return due.length;
}

const PRIVACY_FIELDS: Record<keyof PrivacySettingsInput, string> = {
  profileVisibility: "profile_visibility",
  showAge: "show_age",
  showCity: "show_city",
  showReceivedGifts: "show_received_gifts",
  vibeAnswersVisibility: "vibe_answers_visibility",
  loveDnaVisibility: "love_dna_visibility",
  allowGiftsFrom: "allow_gifts_from",
  allowCompliments: "allow_compliments",
  streaksEnabled: "streaks_enabled",
  readReceipts: "read_receipts",
  showOnlineStatus: "show_online_status",
  shareLoveDnaPublicly: "share_love_dna_publicly",
  analyticsConsent: "analytics_consent",
};

type CheckinRow = { id: string; label: string; check_in_at: Date; status: "SCHEDULED" | "SAFE" | "MISSED" | "CANCELLED"; trusted_contact_name: string | null; trusted_contact_email: string | null; confirmed_at: Date | null; created_at: Date };
const CHECKIN_COLUMNS = `id, label, check_in_at, status, trusted_contact_name, trusted_contact_email, confirmed_at, created_at`;
function mapCheckin(c: CheckinRow) {
  return {
    id: c.id,
    label: c.label,
    checkInAt: c.check_in_at,
    status: c.status,
    trustedContactName: c.trusted_contact_name,
    hasTrustedContactEmail: Boolean(c.trusted_contact_email),
    confirmedAt: c.confirmed_at,
    createdAt: c.created_at,
  };
}

export const safetyResolvers: Resolvers = {
  Query: {
    blockedUsers: (_p, _a, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx, { allowRestricted: true });
        const rows = await ctx.db.asService((q) =>
          q.query<{ blocked_id: string; display_name: string | null; created_at: Date; storage_path: string | null }>(
            `select b.blocked_id, p.display_name, b.created_at,
                    (select storage_path from public.profile_photos ph where ph.user_id = b.blocked_id and ph.deleted_at is null order by position limit 1) as storage_path
             from public.blocks b left join public.profiles p on p.user_id = b.blocked_id where b.blocker_id = $1 order by b.created_at desc`,
            [viewer.id],
          ),
        );
        return rows.map((r) => ({ userId: r.blocked_id, displayName: r.display_name ?? "Former member", avatarSeed: avatarSeedFor(r.blocked_id, r.storage_path), blockedAt: r.created_at }));
      }),
    myReports: (_p, _a, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx, { allowRestricted: true });
        const rows = await ctx.db.asUser(viewer.id, (q) =>
          q.query<ReportRow>(`select id, target_kind, target_id, reason, status, created_at from public.reports where reporter_id = $1 order by created_at desc limit 50`, [viewer.id]),
        );
        return rows.map(mapReport);
      }),
    safetyCheckins: (_p, _a, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        await processMissedCheckins(ctx.db, viewer.id);
        const rows = await ctx.db.asUser(viewer.id, (q) =>
          q.query<CheckinRow>(`select ${CHECKIN_COLUMNS} from public.safety_checkins where user_id = $1 order by check_in_at desc limit 20`, [viewer.id]),
        );
        return rows.map(mapCheckin);
      }),
    myCompliments: (_p, _a, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        return ctx.db.asUser(viewer.id, (q) =>
          q.query<{ id: string; body: string; createdAt: Date }>(
            `select id, body, created_at as "createdAt" from public.compliments where to_user = auth.uid() and status = 'DELIVERED' order by created_at desc limit 30`,
          ),
        );
      }),
    safetyTips: () => SAFETY_TIPS,
  },

  Mutation: {
    blockUser: (_p, { userId }, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx, { allowRestricted: true });
        const target = assertUuid(userId, "user id");
        if (target === viewer.id) throw badInput("You can't block yourself.");
        await ctx.db.asService(async (q) => {
          const exists = await q.one(`select 1 from public.users where id = $1`, [target]);
          if (!exists) throw notFound("That person");
          await q.query(`insert into public.blocks (blocker_id, blocked_id) values ($1, $2) on conflict do nothing`, [viewer.id, target]);
          // A block ends everything between the two people, silently.
          const ended = await q.query<{ conversation_id: string | null }>(
            `update public.matches set ended_at = now(), ended_by = $1, end_reason = 'blocked'
             where user_a = least($1::uuid, $2::uuid) and user_b = greatest($1::uuid, $2::uuid) and ended_at is null returning conversation_id`,
            [viewer.id, target],
          );
          for (const m of ended) if (m.conversation_id) await q.query(`update public.conversations set closed_at = now() where id = $1`, [m.conversation_id]);
          await q.query(`delete from public.likes where (from_user = $1 and to_user = $2) or (from_user = $2 and to_user = $1)`, [viewer.id, target]);
          await q.query(
            `update public.chemistry_sessions set stage = 'ENDED', ended_by = $1
             where ((user_a = $1 and user_b = $2) or (user_a = $2 and user_b = $1)) and stage not in ('ENDED', 'CONNECTED')`,
            [viewer.id, target],
          );
          await audit(q, { actorId: viewer.id, action: "safety.block", targetType: "user", targetId: target });
        });
        return true;
      }),

    unblockUser: (_p, { userId }, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx, { allowRestricted: true });
        await ctx.db.asService(async (q) => {
          await q.query(`delete from public.blocks where blocker_id = $1 and blocked_id = $2`, [viewer.id, assertUuid(userId, "user id")]);
          await audit(q, { actorId: viewer.id, action: "safety.unblock", targetType: "user", targetId: userId });
        });
        return true;
      }),

    reportUser: (_p, { input }, ctx) =>
      guard(async () => {
        const target = assertUuid(input.userId, "user id");
        const exists = await ctx.db.asService((q) => q.one(`select 1 from public.users where id = $1`, [target]));
        if (!exists) throw notFound("That person");
        return createReport(ctx, { targetKind: "USER", targetId: target, targetUserId: target, reason: input.reason, details: input.details });
      }),

    reportActivity: (_p, { activityId, reason, details }, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        const a = await ctx.db.asUser(viewer.id, (q) => q.one<{ id: string; host_id: string }>(`select id, host_id from public.activities where id = $1`, [assertUuid(activityId, "activity id")]));
        if (!a) throw notFound("That activity");
        return createReport(ctx, { targetKind: "ACTIVITY", targetId: a.id, targetUserId: a.host_id, reason, details });
      }),

    reportMessage: (_p, { messageId, reason, details }, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        const m = await ctx.db.asUser(viewer.id, (q) => q.one<{ id: string; sender_id: string }>(`select id, sender_id from public.messages where id = $1`, [assertUuid(messageId, "message id")]));
        if (!m) throw notFound("That message");
        return createReport(ctx, { targetKind: "MESSAGE", targetId: m.id, targetUserId: m.sender_id, reason, details });
      }),

    updatePrivacySettings: (_p, { input }, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx, { allowRestricted: true });
        const sets: string[] = [];
        const params: unknown[] = [viewer.id];
        for (const [key, column] of Object.entries(PRIVACY_FIELDS) as [keyof PrivacySettingsInput, string][]) {
          const value = input[key];
          if (value === undefined || value === null) continue;
          params.push(value);
          sets.push(`${column} = $${params.length}`);
        }
        const row = await ctx.db.asUser(viewer.id, (q) =>
          q.one<Parameters<typeof mapPrivacy>[0] & Record<string, unknown>>(
            sets.length
              ? `update public.privacy_settings set ${sets.join(", ")} where user_id = $1 returning ${PRIVACY_COLUMNS}`
              : `select ${PRIVACY_COLUMNS} from public.privacy_settings where user_id = $1`,
            params,
          ),
        );
        if (input.profileVisibility === "HIDDEN") {
          await ctx.db.asUser(viewer.id, (q) => q.query(`update public.user_preferences set discoverable = false where user_id = $1`, [viewer.id]));
        }
        ctx.loaders.publicFacts.clear(viewer.id);
        return mapPrivacy(row!);
      }),

    requestAccountDeletion: (_p, { confirmation }, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx, { allowRestricted: true });
        if (confirmation.trim() !== "DELETE") throw badInput("Type DELETE to confirm.");
        await ctx.db.asService(async (q) => {
          await q.query(`update public.users set status = 'PENDING_DELETION', deletion_requested_at = now() where id = $1 and status in ('ACTIVE', 'SUSPENDED')`, [viewer.id]);
          await q.query(`update public.user_preferences set discoverable = false where user_id = $1`, [viewer.id]);
          await q.query(`delete from public.chemistry_queue where user_id = $1`, [viewer.id]);
          await audit(q, { actorId: viewer.id, action: "account.deletion_requested", ip: ctx.ip });
        });
        ctx.viewer = await loadViewer(ctx.db, viewer.id);
        return ctx.viewer!;
      }),

    cancelAccountDeletion: (_p, _a, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx, { allowRestricted: true });
        await ctx.db.asService(async (q) => {
          await q.query(`update public.users set status = 'ACTIVE', deletion_requested_at = null where id = $1 and status = 'PENDING_DELETION'`, [viewer.id]);
          await q.query(
            `update public.user_preferences up set discoverable = case when up.mode = 'DATING' then p.dating_enabled else p.friendship_enabled end
             from public.profiles p where p.user_id = up.user_id and up.user_id = $1`,
            [viewer.id],
          );
          await audit(q, { actorId: viewer.id, action: "account.deletion_cancelled" });
        });
        ctx.viewer = await loadViewer(ctx.db, viewer.id);
        return ctx.viewer!;
      }),

    scheduleSafetyCheckin: (_p, { input }, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        const v = parseInput(checkinSchema, { ...input, checkInAt: new Date(input.checkInAt).toISOString() });
        const at = Date.parse(v.checkInAt);
        if (at < Date.now() + 5 * 60_000 || at > Date.now() + 7 * 86_400_000) throw badInput("Pick a check-in time between 5 minutes and 7 days from now.");
        const row = await ctx.db.asUser(viewer.id, (q) =>
          q.one<CheckinRow>(
            `insert into public.safety_checkins (user_id, label, check_in_at, trusted_contact_name, trusted_contact_email, match_id, activity_id)
             values ($1, $2, $3, $4, $5, $6, $7) returning ${CHECKIN_COLUMNS}`,
            [viewer.id, v.label, v.checkInAt, v.trustedContactName || null, v.trustedContactEmail || null, v.matchId ?? null, v.activityId ?? null],
          ),
        );
        return mapCheckin(row!);
      }),

    confirmSafetyCheckin: (_p, { id }, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        const row = await ctx.db.asUser(viewer.id, (q) =>
          q.one<CheckinRow>(
            `update public.safety_checkins set status = 'SAFE', confirmed_at = now() where id = $1 and user_id = auth.uid() and status in ('SCHEDULED', 'MISSED') returning ${CHECKIN_COLUMNS}`,
            [assertUuid(id, "check-in id")],
          ),
        );
        if (!row) throw notFound("That check-in");
        return mapCheckin(row);
      }),

    cancelSafetyCheckin: (_p, { id }, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        const row = await ctx.db.asUser(viewer.id, (q) =>
          q.one<CheckinRow>(
            `update public.safety_checkins set status = 'CANCELLED' where id = $1 and user_id = auth.uid() and status = 'SCHEDULED' returning ${CHECKIN_COLUMNS}`,
            [assertUuid(id, "check-in id")],
          ),
        );
        if (!row) throw notFound("That check-in");
        return mapCheckin(row);
      }),

    sendCompliment: (_p, { profileId, body }, ctx) =>
      guard(async () => {
        const viewer = requireOnboarded(ctx);
        enforce("compliment", viewer.id);
        const target = assertUuid(profileId, "profile id");
        const text = body.trim();
        if (text.length < 3 || text.length > 200) throw badInput("Compliments are 3 to 200 characters.");
        const screen = screenText(text);
        if (screen.verdict !== "ALLOW") throw badInput("Keep compliments kind and simple: no links, contact details or requests.");
        const visible = await ctx.loaders.profile.load(target);
        if (!visible || target === viewer.id) throw notFound("That profile");
        const since = new Date(Date.now() - 1000);
        await ctx.db.asService(async (q) => {
          const allowed = await q.one<{ allow_compliments: boolean }>(`select allow_compliments from public.privacy_settings where user_id = $1`, [target]);
          if (!allowed?.allow_compliments) throw new AppError("FORBIDDEN", "This person isn't receiving compliments right now.");
          const recent = await q.one(`select 1 from public.compliments where from_user = $1 and to_user = $2 and created_at > now() - interval '7 days'`, [viewer.id, target]);
          if (recent) throw new AppError("RATE_LIMITED", "You've already sent this person a compliment this week.");
          await q.query(`insert into public.compliments (from_user, to_user, body) values ($1, $2, $3)`, [viewer.id, target, text]);
          await notify(q, { userId: target, kind: "COMPLIMENT", title: "Someone sent you an anonymous compliment", body: text, link: "/app/profile?tab=compliments" });
        });
        await publishNotificationsSince(ctx.db, ctx.pubsub, [target], since);
        return true;
      }),

    hideCompliment: (_p, { id, report }, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        const complimentId = assertUuid(id, "compliment id");
        const owned = await ctx.db.asUser(viewer.id, (q) =>
          q.one(`update public.compliments set status = $2 where id = $1 and to_user = auth.uid() returning id`, [complimentId, report ? "REPORTED" : "HIDDEN"]),
        );
        if (!owned) throw notFound("That compliment");
        if (report) {
          // The recipient never learns the sender; moderators see it via the service role.
          await ctx.db.asService(async (q) => {
            const c = await q.one<{ from_user: string }>(`select from_user from public.compliments where id = $1`, [complimentId]);
            await q.query(
              `insert into public.reports (reporter_id, target_user_id, target_kind, target_id, reason) values ($1, $2, 'COMPLIMENT', $3, 'HARASSMENT') on conflict do nothing`,
              [viewer.id, c?.from_user ?? null, complimentId],
            );
          });
        }
        return true;
      }),
  },
};
