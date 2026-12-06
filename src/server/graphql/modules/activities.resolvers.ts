import { activityInputSchema } from "@/lib/validation";
import { screenText } from "@/server/domain/moderation";
import { audit, notify, publishNotificationsSince } from "@/server/services/activityLog";
import { recordMilestone, recordStreak } from "@/server/services/engagement";
import { confirmUpload, deleteMedia, mediaUrl } from "@/server/services/storage";
import type { Queryable } from "@/server/db";
import { requireOnboarded, requireViewer, type GraphQLContext } from "../context";
import { AppError, badInput, forbidden, guard, notFound } from "../errors";
import type { ActivityInput, Resolvers } from "../generated/resolvers-types";
import type { ActivityCategoryModel, ActivityModel, ActivityRequestModel, ExternalEventModel } from "../models";
import { ACTIVITY_COLUMNS, EVENT_COLUMNS } from "../models";
import { enforce } from "../rateLimit";
import { assertUuid, clampFirst, decodeCursor, encodeCursor, parseInput } from "../util";

export const ACTIVITY_SAFETY_TIPS = [
  "Meet in a public place and keep the first meet-up in a group setting.",
  "Tell a friend where you're going, or schedule a safety check-in in SoftLifeMatch.",
  "Trust your instincts. You can leave an activity and report anything that feels wrong.",
];

const selectActivity = `select ${ACTIVITY_COLUMNS} from public.activities a`;

function validateInput(input: ActivityInput) {
  const values = parseInput(activityInputSchema, {
    ...input,
    startsAt: new Date(input.startsAt).toISOString(),
    endsAt: input.endsAt ? new Date(input.endsAt).toISOString() : null,
  });
  for (const text of [values.title, values.description]) {
    if (screenText(text).verdict === "BLOCK") throw badInput("That listing looks like spam. Remove repeated links or contact details.");
  }
  return values;
}

async function loadActivity(ctx: GraphQLContext, id: string): Promise<ActivityModel> {
  const viewer = requireViewer(ctx);
  const row = await ctx.db.asUser(viewer.id, (q) => q.one<ActivityModel>(`${selectActivity} where a.id = $1`, [assertUuid(id, "activity id")]));
  if (!row) throw notFound("That activity");
  ctx.loaders.activityViewerState.clear(row.id);
  ctx.loaders.activityParticipantCount.clear(row.id);
  return row;
}

async function hostName(q: Queryable, userId: string) {
  return (await q.one<{ display_name: string }>(`select display_name from public.profiles where user_id = $1`, [userId]))?.display_name ?? "Someone";
}

async function participantIds(q: Queryable, activityId: string): Promise<string[]> {
  return (await q.query<{ user_id: string }>(`select user_id from public.activity_participants where activity_id = $1 and left_at is null`, [activityId])).map((r) => r.user_id);
}

export const activityResolvers: Resolvers = {
  Activity: {
    category: async (a, _x, ctx) => {
      const c = await ctx.loaders.activityCategory.load(a.category_id);
      if (!c) throw notFound("Activity category");
      return c;
    },
    imageUrl: (a) => mediaUrl(a.image_path),
    externalEvent: async (a, _x, ctx) => {
      if (!a.external_event_id) return null;
      return ctx.db.asService((q) => q.one<ExternalEventModel>(`select ${EVENT_COLUMNS} from public.external_events e where e.id = $1 and not e.hidden`, [a.external_event_id]));
    },
    startsAt: (a) => a.starts_at,
    endsAt: (a) => a.ends_at,
    areaLabel: (a) => a.area_label,
    maxParticipants: (a) => a.max_participants,
    participantCount: (a, _x, ctx) => ctx.loaders.activityParticipantCount.load(a.id),
    spotsLeft: async (a, _x, ctx) => Math.max(0, a.max_participants - (await ctx.loaders.activityParticipantCount.load(a.id))),
    host: (a, _x, ctx) => ctx.loaders.profile.load(a.host_id),
    isHost: (a, _x, ctx) => a.host_id === ctx.viewer?.id,
    isParticipant: async (a, _x, ctx) => (await ctx.loaders.activityViewerState.load(a.id)).isParticipant,
    myRequestStatus: async (a, _x, ctx) => {
      const s = await ctx.loaders.activityViewerState.load(a.id);
      return (s.requestStatus as "PENDING" | "APPROVED" | "DECLINED" | "WITHDRAWN" | null) ?? null;
    },
    participants: async (a, _x, ctx) => {
      const viewer = requireViewer(ctx);
      const ids = await ctx.db.asUser(viewer.id, (q) => participantIds(q, a.id));
      const profiles = await Promise.all(ids.map((id) => ctx.loaders.profile.load(id)));
      return profiles.filter((p): p is NonNullable<typeof p> => Boolean(p));
    },
    pendingRequests: async (a, _x, ctx) => {
      if (a.host_id !== ctx.viewer?.id) return [];
      return ctx.db.asUser(ctx.viewer.id, (q) =>
        q.query<ActivityRequestModel>(
          `select id, activity_id, user_id, status, message, created_at from public.activity_requests where activity_id = $1 and status = 'PENDING' order by created_at`,
          [a.id],
        ),
      );
    },
    conversationId: async (a, _x, ctx) => {
      if (!a.conversation_id) return null;
      const s = await ctx.loaders.activityViewerState.load(a.id);
      return s.isParticipant ? a.conversation_id : null;
    },
    safetyTips: () => ACTIVITY_SAFETY_TIPS,
    cancelReason: (a) => a.cancel_reason,
    createdAt: (a) => a.created_at,
  },

  ActivityRequest: {
    createdAt: (r) => r.created_at,
    profile: (r, _x, ctx) => ctx.loaders.profile.load(r.user_id),
  },

  Query: {
    activityCategories: (_p, _a, ctx) =>
      ctx.db.asService((q) => q.query<ActivityCategoryModel>(`select id, slug, name, icon, tone from public.activity_categories order by position`)),

    activities: (_p, { filter, first, after }, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        const n = clampFirst(first, 20);
        const cursor = decodeCursor(after);
        const rows = await ctx.db.asUser(viewer.id, (q) =>
          q.query<ActivityModel & { starts_at: Date }>(
            `${selectActivity}
             where a.status in ('OPEN', 'FULL')
               and a.starts_at >= coalesce($1::timestamptz, now())
               and ($2::timestamptz is null or a.starts_at <= $2::timestamptz)
               and ($3::uuid is null or a.category_id = $3::uuid)
               and ($4::text is null or lower(a.city) = lower($4))
               and ($5::text is null or a.intention = $5 or a.intention = 'OPEN')
               and ($6::timestamptz is null or (a.starts_at, a.id) > ($6::timestamptz, $7::uuid))
               and ($9::uuid is null or a.external_event_id = $9::uuid)
             order by a.starts_at, a.id limit $8`,
            [
              filter?.from ?? null,
              filter?.to ?? null,
              filter?.categoryId ? assertUuid(filter.categoryId, "category id") : null,
              filter?.city ?? null,
              filter?.intention ?? null,
              cursor?.createdAt ?? null,
              cursor?.id ?? null,
              n + 1,
              filter?.externalEventId ? assertUuid(filter.externalEventId, "event id") : null,
            ],
          ),
        );
        const hasNextPage = rows.length > n;
        const nodes = hasNextPage ? rows.slice(0, n) : rows;
        const last = nodes[nodes.length - 1];
        return { nodes, pageInfo: { hasNextPage, endCursor: last ? encodeCursor(last.starts_at, last.id) : null } };
      }),

    discoverActivities: (_p, { first }, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        const n = clampFirst(first, 12, 30);
        return ctx.db.asUser(viewer.id, (q) =>
          q.query<ActivityModel>(
            `with me as (select city, dating_enabled, favourite_activities from public.profiles where user_id = auth.uid())
             select ${ACTIVITY_COLUMNS} from public.activities a
             join public.activity_categories c on c.id = a.category_id, me
             where a.status = 'OPEN' and a.starts_at > now() and a.host_id <> auth.uid()
               and (a.intention <> 'DATING' or me.dating_enabled)
               and not exists (select 1 from public.activity_participants p where p.activity_id = a.id and p.user_id = auth.uid() and p.left_at is null)
             order by (lower(a.city) = lower(me.city)) desc nulls last,
                      (c.slug = any(me.favourite_activities)) desc,
                      a.starts_at
             limit $1`,
            [n],
          ),
        );
      }),

    activity: (_p, { id }, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        return ctx.db.asUser(viewer.id, (q) => q.one<ActivityModel>(`${selectActivity} where a.id = $1`, [assertUuid(id, "activity id")]));
      }),

    myActivities: (_p, _a, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        return ctx.db.asUser(viewer.id, (q) =>
          q.query<ActivityModel>(
            `${selectActivity}
             where (a.host_id = auth.uid()
                    or exists (select 1 from public.activity_participants p where p.activity_id = a.id and p.user_id = auth.uid() and p.left_at is null)
                    or exists (select 1 from public.activity_requests r where r.activity_id = a.id and r.user_id = auth.uid() and r.status = 'PENDING'))
               and a.status <> 'REMOVED' and a.starts_at > now() - interval '7 days'
             order by a.starts_at`,
          ),
        );
      }),
  },

  Mutation: {
    createActivity: (_p, { input }, ctx) =>
      guard(async () => {
        const viewer = requireOnboarded(ctx);
        enforce("activity", viewer.id);
        const v = validateInput(input);
        // A Go Together plan must point at a real, visible, upcoming public event.
        let eventId: string | null = null;
        if (input.externalEventId) {
          eventId = assertUuid(input.externalEventId, "event id");
          const ev = await ctx.db.asService((q) =>
            q.one(`select id from public.external_events e where e.id = $1 and not e.hidden and e.status = 'SCHEDULED' and coalesce(e.ends_at, e.starts_at + interval '3 hours') > now()`, [eventId]),
          );
          if (!ev) throw badInput("That event isn't available any more.");
        }
        const id = await ctx.db.asUser(viewer.id, async (q) => {
          if (v.intention === "DATING") {
            const p = await q.one<{ dating_enabled: boolean }>(`select dating_enabled from public.profiles where user_id = $1`, [viewer.id]);
            if (!p?.dating_enabled) throw badInput("Switch on dating mode to host a dating activity, or choose friendship or open to both.");
          }
          const row = await q.one<{ id: string }>(
            `insert into public.activities (host_id, category_id, title, description, starts_at, ends_at, area_label, city, max_participants, intention, country_code, external_event_id)
             values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10, coalesce((select country_code from public.profiles where user_id = $1::uuid), 'NG'), $11) returning id`,
            [viewer.id, v.categoryId, v.title, v.description, v.startsAt, v.endsAt ?? null, v.areaLabel, v.city, v.maxParticipants, v.intention, eventId],
          );
          return row!.id;
        });
        await ctx.db.asService(async (q) => {
          const conv = await q.one<{ id: string }>(`insert into public.conversations (kind, title, activity_id) values ('ACTIVITY', $1, $2) returning id`, [v.title, id]);
          await q.query(`update public.activities set conversation_id = $2 where id = $1`, [id, conv!.id]);
          await q.query(`insert into public.activity_participants (activity_id, user_id, role) values ($1, $2, 'HOST')`, [id, viewer.id]);
          await q.query(`insert into public.conversation_members (conversation_id, user_id) values ($1, $2)`, [conv!.id, viewer.id]);
          await q.query(`insert into public.messages (conversation_id, sender_id, kind, body) values ($1, $2, 'SYSTEM', $3)`, [
            conv!.id,
            viewer.id,
            "Group chat created. Approved guests will join here. Agree on a public meeting point together.",
          ]);
          await audit(q, { actorId: viewer.id, action: "activity.created", targetType: "activity", targetId: id });
        });
        await recordStreak(ctx.db, viewer.id, "ACTIVITY");
        return loadActivity(ctx, id);
      }),

    updateActivity: (_p, { id, input }, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        const activity = await loadActivity(ctx, id);
        if (activity.host_id !== viewer.id) throw forbidden("Only the host can edit this activity.");
        if (!["OPEN", "FULL"].includes(activity.status)) throw badInput("This activity can no longer be edited.");
        const v = validateInput(input);
        const since = new Date(Date.now() - 1000);
        const recipients = await ctx.db.asService(async (q) => {
          const ids = await participantIds(q, activity.id);
          if (v.maxParticipants < ids.length) throw badInput(`${ids.length} people have already joined; the limit can't be lower than that.`);
          await q.query(
            `update public.activities set category_id = $2, title = $3, description = $4, starts_at = $5, ends_at = $6, area_label = $7, city = $8,
               max_participants = $9::smallint, intention = $10, status = case when $9::smallint <= $11::int then 'FULL' else 'OPEN' end where id = $1`,
            [activity.id, v.categoryId, v.title, v.description, v.startsAt, v.endsAt ?? null, v.areaLabel, v.city, v.maxParticipants, v.intention, ids.length],
          );
          const others = ids.filter((u) => u !== viewer.id);
          for (const u of others) await notify(q, { userId: u, kind: "ACTIVITY_UPDATED", title: `“${v.title}” was updated`, body: "Check the new details.", link: `/app/activities/${activity.id}` });
          return others;
        });
        await publishNotificationsSince(ctx.db, ctx.pubsub, recipients, since);
        return loadActivity(ctx, activity.id);
      }),

    requestToJoinActivity: (_p, { activityId, message }, ctx) =>
      guard(async () => {
        const viewer = requireOnboarded(ctx);
        const activity = await loadActivity(ctx, activityId);
        if (activity.host_id === viewer.id) throw badInput("You're hosting this activity.");
        if (activity.status !== "OPEN") throw badInput(activity.status === "FULL" ? "This activity is full." : "This activity isn't taking requests.");
        if (new Date(activity.starts_at).getTime() < Date.now()) throw badInput("This activity has already started.");
        const note = message?.trim().slice(0, 300) || null;
        if (note && screenText(note).verdict === "BLOCK") throw badInput("That message looks like spam.");
        const since = new Date(Date.now() - 1000);
        const alreadyRequested = await ctx.db.asUser(viewer.id, async (q) => {
          if (activity.intention === "DATING") {
            const p = await q.one<{ dating_enabled: boolean }>(`select dating_enabled from public.profiles where user_id = $1`, [viewer.id]);
            if (!p?.dating_enabled) throw badInput("This is a dating activity. Switch on dating mode if you'd like to join.");
          }
          const existing = await q.one<{ status: string }>(`select status from public.activity_requests where activity_id = $1 and user_id = $2`, [activity.id, viewer.id]);
          if (existing?.status === "DECLINED") throw badInput("The host isn't able to add you to this one.");
          return existing?.status === "PENDING" || existing?.status === "APPROVED";
        });
        if (alreadyRequested) return loadActivity(ctx, activity.id);
        await ctx.db.asService(async (q) => {
          await q.query(
            `insert into public.activity_requests (activity_id, user_id, message) values ($1, $2, $3)
             on conflict (activity_id, user_id) do update set status = 'PENDING', message = excluded.message, decided_at = null
             where public.activity_requests.status = 'WITHDRAWN'`,
            [activity.id, viewer.id, note],
          );
          await notify(q, {
            userId: activity.host_id,
            kind: "ACTIVITY_REQUEST",
            title: `${await hostName(q, viewer.id)} wants to join “${activity.title}”`,
            body: note,
            link: `/app/activities/${activity.id}`,
          });
        });
        await publishNotificationsSince(ctx.db, ctx.pubsub, [activity.host_id], since);
        return loadActivity(ctx, activity.id);
      }),

    withdrawActivityRequest: (_p, { activityId }, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        const activity = await loadActivity(ctx, activityId);
        await ctx.db.asService((q) =>
          q.query(`update public.activity_requests set status = 'WITHDRAWN', decided_at = now() where activity_id = $1 and user_id = $2 and status = 'PENDING'`, [activity.id, viewer.id]),
        );
        return loadActivity(ctx, activity.id);
      }),

    approveActivityRequest: (_p, { requestId }, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        const since = new Date(Date.now() - 1000);
        const { activityId, guestId } = await ctx.db.asService(async (q) => {
          const req = await q.one<{ id: string; activity_id: string; user_id: string; status: string }>(
            `select r.id, r.activity_id, r.user_id, r.status from public.activity_requests r where r.id = $1 for update`,
            [assertUuid(requestId, "request id")],
          );
          if (!req) throw notFound("That request");
          const a = await q.one<{ host_id: string; status: string; max_participants: number; conversation_id: string | null; title: string }>(
            `select host_id, status, max_participants, conversation_id, title from public.activities where id = $1 for update`,
            [req.activity_id],
          );
          if (!a || a.host_id !== viewer.id) throw forbidden("Only the host can approve requests.");
          if (req.status !== "PENDING") throw badInput("This request has already been handled.");
          const count = (await participantIds(q, req.activity_id)).length;
          if (a.status !== "OPEN" || count >= a.max_participants) throw new AppError("CONFLICT", "This activity is full.");
          await q.query(`update public.activity_requests set status = 'APPROVED', decided_at = now() where id = $1`, [req.id]);
          await q.query(
            `insert into public.activity_participants (activity_id, user_id, role) values ($1, $2, 'GUEST')
             on conflict (activity_id, user_id) do update set left_at = null, joined_at = now()`,
            [req.activity_id, req.user_id],
          );
          if (a.conversation_id) {
            await q.query(
              `insert into public.conversation_members (conversation_id, user_id) values ($1, $2) on conflict (conversation_id, user_id) do update set left_at = null`,
              [a.conversation_id, req.user_id],
            );
            await q.query(`insert into public.messages (conversation_id, sender_id, kind, body) values ($1, $2, 'SYSTEM', $3)`, [
              a.conversation_id,
              req.user_id,
              `${await hostName(q, req.user_id)} joined the group.`,
            ]);
          }
          if (count + 1 >= a.max_participants) await q.query(`update public.activities set status = 'FULL' where id = $1`, [req.activity_id]);
          await notify(q, { userId: req.user_id, kind: "ACTIVITY_APPROVED", title: `You're in: “${a.title}”`, body: "Say hi in the group chat.", link: `/app/activities/${req.activity_id}` });
          // Shared-activity milestone for existing connections who are now in the same activity.
          const matches = await q.query<{ id: string }>(
            `select m.id from public.matches m join public.activity_participants p on p.activity_id = $1 and p.left_at is null
             where m.ended_at is null and ((m.user_a = $2 and m.user_b = p.user_id) or (m.user_b = $2 and m.user_a = p.user_id))`,
            [req.activity_id, req.user_id],
          );
          for (const m of matches) await recordMilestone(q, m.id, "SHARED_ACTIVITY");
          return { activityId: req.activity_id, guestId: req.user_id };
        });
        await recordStreak(ctx.db, guestId, "ACTIVITY");
        await publishNotificationsSince(ctx.db, ctx.pubsub, [guestId], since);
        return loadActivity(ctx, activityId);
      }),

    declineActivityRequest: (_p, { requestId }, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        const activityId = await ctx.db.asService(async (q) => {
          const req = await q.one<{ id: string; activity_id: string; status: string }>(`select id, activity_id, status from public.activity_requests where id = $1`, [
            assertUuid(requestId, "request id"),
          ]);
          if (!req) throw notFound("That request");
          const a = await q.one<{ host_id: string }>(`select host_id from public.activities where id = $1`, [req.activity_id]);
          if (a?.host_id !== viewer.id) throw forbidden("Only the host can decline requests.");
          // Declines are silent: the requester simply isn't added.
          await q.query(`update public.activity_requests set status = 'DECLINED', decided_at = now() where id = $1 and status = 'PENDING'`, [req.id]);
          return req.activity_id;
        });
        return loadActivity(ctx, activityId);
      }),

    leaveActivity: (_p, { activityId }, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        const activity = await loadActivity(ctx, activityId);
        if (activity.host_id === viewer.id) throw badInput("Hosts can cancel the activity instead of leaving it.");
        await ctx.db.asService(async (q) => {
          await q.query(`update public.activity_participants set left_at = now() where activity_id = $1 and user_id = $2 and left_at is null`, [activity.id, viewer.id]);
          await q.query(`update public.activity_requests set status = 'WITHDRAWN' where activity_id = $1 and user_id = $2`, [activity.id, viewer.id]);
          if (activity.conversation_id) {
            await q.query(`update public.conversation_members set left_at = now() where conversation_id = $1 and user_id = $2`, [activity.conversation_id, viewer.id]);
          }
          await q.query(`update public.activities set status = 'OPEN' where id = $1 and status = 'FULL'`, [activity.id]);
        });
        return loadActivity(ctx, activity.id);
      }),

    setActivityImage: (_p, { activityId, uploadToken }, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        const id = assertUuid(activityId, "activity id");
        const { path } = await confirmUpload(uploadToken, viewer.id, ["ACTIVITY_IMAGE"]);
        const { row, old } = await ctx.db.asService(async (q) => {
          const a = await q.one<{ host_id: string; image_path: string | null }>(`select host_id, image_path from public.activities where id = $1`, [id]);
          if (!a) throw notFound("Activity");
          if (a.host_id !== viewer.id && viewer.role === "USER") throw forbidden("Only the host or staff can change the picture.");
          await q.query(`update public.activities set image_path = $2 where id = $1`, [id, path]);
          const updated = await q.one<ActivityModel>(`${selectActivity} where a.id = $1`, [id]);
          return { row: updated!, old: a.image_path };
        });
        if (old) void deleteMedia([old]).catch(() => undefined);
        return row;
      }),

    removeActivityImage: (_p, { activityId }, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        const id = assertUuid(activityId, "activity id");
        const { row, old } = await ctx.db.asService(async (q) => {
          const a = await q.one<{ host_id: string; image_path: string | null }>(`select host_id, image_path from public.activities where id = $1`, [id]);
          if (!a) throw notFound("Activity");
          if (a.host_id !== viewer.id && viewer.role === "USER") throw forbidden("Only the host or staff can change the picture.");
          await q.query(`update public.activities set image_path = null where id = $1`, [id]);
          const updated = await q.one<ActivityModel>(`${selectActivity} where a.id = $1`, [id]);
          return { row: updated!, old: a.image_path };
        });
        if (old) void deleteMedia([old]).catch(() => undefined);
        return row;
      }),

    cancelActivity: (_p, { activityId, reason }, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        const activity = await loadActivity(ctx, activityId);
        if (activity.host_id !== viewer.id) throw forbidden("Only the host can cancel this activity.");
        const why = reason.trim().slice(0, 300);
        if (why.length < 3) throw badInput("Let guests know briefly why it's cancelled.");
        const since = new Date(Date.now() - 1000);
        const recipients = await ctx.db.asService(async (q) => {
          await q.query(`update public.activities set status = 'CANCELLED', cancel_reason = $2 where id = $1`, [activity.id, why]);
          const ids = (await participantIds(q, activity.id)).filter((u) => u !== viewer.id);
          for (const u of ids) await notify(q, { userId: u, kind: "ACTIVITY_CANCELLED", title: `“${activity.title}” was cancelled`, body: why, link: `/app/activities/${activity.id}` });
          await audit(q, { actorId: viewer.id, action: "activity.cancelled", targetType: "activity", targetId: activity.id });
          return ids;
        });
        await publishNotificationsSince(ctx.db, ctx.pubsub, recipients, since);
        return loadActivity(ctx, activity.id);
      }),
  },
};
