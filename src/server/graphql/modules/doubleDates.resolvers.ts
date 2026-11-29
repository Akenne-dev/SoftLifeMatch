import type { Queryable } from "@/server/db";
import { screenText } from "@/server/domain/moderation";
import { notify, publishNotificationsSince } from "@/server/services/activityLog";
import { requireOnboarded, requireViewer, type GraphQLContext } from "../context";
import { badInput, forbidden, guard, notFound } from "../errors";
import type { Resolvers } from "../generated/resolvers-types";
import type { DoubleDateGroupModel, DoubleDateMatchModel, ProfileModel } from "../models";
import { PROFILE_COLUMNS } from "../models";
import { assertUuid } from "../util";

/**
 * Double Dates: two friends form a group and discover other pairs. Entirely
 * separate from one-to-one matching: a group like never creates a personal
 * match, and the group chat includes all four people.
 */
const GROUP_COLUMNS = `g.id, g.name, g.bio, g.city, g.status, g.created_by, g.created_at`;

async function memberIds(q: Queryable, groupId: string, accepted = true): Promise<string[]> {
  return (
    await q.query<{ user_id: string }>(
      `select user_id from public.double_date_members where group_id = $1 and ${accepted ? "status = 'ACCEPTED'" : "status in ('ACCEPTED', 'INVITED')"}`,
      [groupId],
    )
  ).map((r) => r.user_id);
}

async function loadGroup(ctx: GraphQLContext, id: string): Promise<DoubleDateGroupModel> {
  const viewer = requireViewer(ctx);
  const g = await ctx.db.asUser(viewer.id, (q) => q.one<DoubleDateGroupModel>(`select ${GROUP_COLUMNS} from public.double_date_groups g where g.id = $1`, [assertUuid(id, "group id")]));
  if (!g) throw notFound("That double-date group");
  return g;
}

export const doubleDateResolvers: Resolvers = {
  DoubleDateGroup: {
    members: async (g, _a, ctx) => {
      const viewer = requireViewer(ctx);
      const rows = await ctx.db.asService((q) =>
        q.query<{ user_id: string; status: string }>(`select user_id, status from public.double_date_members where group_id = $1 and status in ('ACCEPTED', 'INVITED') order by created_at`, [g.id]),
      );
      return Promise.all(rows.map(async (r) => ({ profile: await ctx.loaders.profile.load(r.user_id), status: r.status, isMe: r.user_id === viewer.id })));
    },
    isMine: async (g, _a, ctx) => {
      const viewer = requireViewer(ctx);
      return Boolean(await ctx.db.asService((q) => q.one(`select 1 from public.double_date_members where group_id = $1 and user_id = $2 and status in ('ACCEPTED', 'INVITED')`, [g.id, viewer.id])));
    },
    likedByMyGroup: async (g, _a, ctx) => {
      const viewer = requireViewer(ctx);
      return Boolean(
        await ctx.db.asService((q) =>
          q.one(
            `select 1 from public.double_date_likes l join public.double_date_members m on m.group_id = l.from_group and m.user_id = $2 and m.status = 'ACCEPTED'
             where l.to_group = $1`,
            [g.id, viewer.id],
          ),
        ),
      );
    },
    createdAt: (g) => g.created_at,
  },
  DoubleDateMatch: {
    groups: async (m, _a, ctx) => Promise.all([loadGroup(ctx, m.group_a), loadGroup(ctx, m.group_b)]),
    conversationId: (m) => m.conversation_id,
    createdAt: (m) => m.created_at,
  },
  Query: {
    myDoubleDateGroups: (_p, _a, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        return ctx.db.asUser(viewer.id, (q) =>
          q.query<DoubleDateGroupModel>(
            `select ${GROUP_COLUMNS} from public.double_date_groups g
             join public.double_date_members m on m.group_id = g.id and m.user_id = auth.uid() and m.status in ('ACCEPTED', 'INVITED')
             where g.status <> 'ARCHIVED' order by g.created_at desc`,
          ),
        );
      }),
    discoverDoubleDateGroups: (_p, _a, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        return ctx.db.asUser(viewer.id, (q) =>
          q.query<DoubleDateGroupModel>(
            `select ${GROUP_COLUMNS} from public.double_date_groups g
             where g.status = 'ACTIVE'
               and not public.is_double_date_member(g.id, auth.uid())
               and not exists (select 1 from public.double_date_members m where m.group_id = g.id and public.is_blocked_between(m.user_id, auth.uid()))
             order by (lower(g.city) = lower((select city from public.profiles where user_id = auth.uid()))) desc nulls last, g.created_at desc
             limit 20`,
          ),
        );
      }),
    doubleDateMatches: (_p, _a, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        return ctx.db.asUser(viewer.id, (q) => q.query<DoubleDateMatchModel>(`select id, group_a, group_b, conversation_id, created_at from public.double_date_matches order by created_at desc`));
      }),
    doubleDateFriendOptions: (_p, _a, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        return ctx.db.asUser(viewer.id, (q) =>
          q.query<ProfileModel>(
            `select ${PROFILE_COLUMNS} from public.profiles p
             where p.user_id in (select case when m.user_a = auth.uid() then m.user_b else m.user_a end from public.matches m
                                 where (m.user_a = auth.uid() or m.user_b = auth.uid()) and m.mode = 'FRIENDSHIP' and m.ended_at is null)
             order by p.display_name`,
          ),
        );
      }),
  },
  Mutation: {
    createDoubleDateGroup: (_p, { input }, ctx) =>
      guard(async () => {
        const viewer = requireOnboarded(ctx);
        const name = input.name.trim();
        if (name.length < 2 || name.length > 50) throw badInput("Group names are 2 to 50 characters.");
        const bio = input.bio?.trim().slice(0, 300) || null;
        for (const t of [name, bio ?? ""]) if (t && screenText(t).verdict === "BLOCK") throw badInput("That looks like spam.");
        const friendId = assertUuid(input.friendId, "friend id");
        const since = new Date(Date.now() - 1000);
        const id = await ctx.db.asService(async (q) => {
          const friendship = await q.one(
            `select 1 from public.matches where user_a = least($1::uuid, $2::uuid) and user_b = greatest($1::uuid, $2::uuid) and mode = 'FRIENDSHIP' and ended_at is null`,
            [viewer.id, friendId],
          );
          if (!friendship) throw badInput("You can invite people you're connected with as friends.");
          const city = (await q.one<{ city: string | null }>(`select city from public.profiles where user_id = $1`, [viewer.id]))?.city ?? null;
          const g = await q.one<{ id: string }>(`insert into public.double_date_groups (name, bio, city, created_by) values ($1, $2, $3, $4) returning id`, [name, bio, city, viewer.id]);
          await q.query(`insert into public.double_date_members (group_id, user_id, status) values ($1, $2, 'ACCEPTED'), ($1, $3, 'INVITED')`, [g!.id, viewer.id, friendId]);
          const me = (await q.one<{ display_name: string }>(`select display_name from public.profiles where user_id = $1`, [viewer.id]))?.display_name ?? "A friend";
          await notify(q, { userId: friendId, kind: "DOUBLE_DATE", title: `${me} invited you to a double-date group`, body: `“${name}”`, link: "/app/double-dates" });
          return g!.id;
        });
        await publishNotificationsSince(ctx.db, ctx.pubsub, [friendId], since);
        return loadGroup(ctx, id);
      }),
    respondToDoubleDateInvite: (_p, { groupId, accept }, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        const id = assertUuid(groupId, "group id");
        await ctx.db.asService(async (q) => {
          const invite = await q.one(`select 1 from public.double_date_members where group_id = $1 and user_id = $2 and status = 'INVITED'`, [id, viewer.id]);
          if (!invite) throw notFound("That invitation");
          await q.query(`update public.double_date_members set status = $3 where group_id = $1 and user_id = $2`, [id, viewer.id, accept ? "ACCEPTED" : "DECLINED"]);
          if (accept) {
            const pending = await q.one(`select 1 from public.double_date_members where group_id = $1 and status = 'INVITED'`, [id]);
            if (!pending) await q.query(`update public.double_date_groups set status = 'ACTIVE' where id = $1`, [id]);
          } else {
            await q.query(`update public.double_date_groups set status = 'ARCHIVED' where id = $1`, [id]);
          }
        });
        return loadGroup(ctx, id);
      }),
    likeDoubleDateGroup: (_p, { fromGroupId, toGroupId }, ctx) =>
      guard(async () => {
        const viewer = requireOnboarded(ctx);
        const from = assertUuid(fromGroupId, "group id");
        const to = assertUuid(toGroupId, "group id");
        if (from === to) throw badInput("Pick another group.");
        const since = new Date(Date.now() - 1000);
        const outcome = await ctx.db.asService(async (q) => {
          const mine = await q.one(
            `select 1 from public.double_date_members m join public.double_date_groups g on g.id = m.group_id and g.status = 'ACTIVE'
             where m.group_id = $1 and m.user_id = $2 and m.status = 'ACCEPTED'`,
            [from, viewer.id],
          );
          if (!mine) throw forbidden("You can like other groups from an active group you're in.");
          const target = await q.one<{ name: string }>(`select name from public.double_date_groups where id = $1 and status = 'ACTIVE'`, [to]);
          if (!target) throw notFound("That group");
          const blocked = await q.one(
            `select 1 from public.double_date_members a join public.double_date_members b on b.group_id = $2
             where a.group_id = $1 and public.is_blocked_between(a.user_id, b.user_id)`,
            [from, to],
          );
          if (blocked) throw notFound("That group");
          await q.query(`insert into public.double_date_likes (from_group, to_group, liked_by) values ($1, $2, $3) on conflict do nothing`, [from, to, viewer.id]);
          const mutual = await q.one(`select 1 from public.double_date_likes where from_group = $1 and to_group = $2`, [to, from]);
          if (!mutual) return { match: null, notifyIds: [] as string[] };
          const a = from < to ? from : to;
          const b = from < to ? to : from;
          const existing = await q.one<DoubleDateMatchModel>(`select id, group_a, group_b, conversation_id, created_at from public.double_date_matches where group_a = $1 and group_b = $2`, [a, b]);
          if (existing) return { match: existing, notifyIds: [] as string[] };
          const conv = await q.one<{ id: string }>(`insert into public.conversations (kind, title) values ('DOUBLE_DATE', 'Double date') returning id`);
          const match = await q.one<DoubleDateMatchModel>(
            `insert into public.double_date_matches (group_a, group_b, conversation_id) values ($1, $2, $3) returning id, group_a, group_b, conversation_id, created_at`,
            [a, b, conv!.id],
          );
          const everyone = [...(await memberIds(q, from)), ...(await memberIds(q, to))];
          for (const u of everyone) {
            await q.query(`insert into public.conversation_members (conversation_id, user_id) values ($1, $2) on conflict do nothing`, [conv!.id, u]);
            await notify(q, { userId: u, kind: "DOUBLE_DATE_MATCH", title: "Double-date match!", body: "Both groups said yes. Plan something fun together.", link: `/app/messages/${conv!.id}` });
          }
          await q.query(`insert into public.messages (conversation_id, sender_id, kind, body) values ($1, $2, 'SYSTEM', $3)`, [
            conv!.id,
            viewer.id,
            "Double-date chat created. Pick a public spot everyone's comfortable with.",
          ]);
          return { match, notifyIds: everyone };
        });
        await publishNotificationsSince(ctx.db, ctx.pubsub, outcome.notifyIds, since);
        return { matched: Boolean(outcome.match), match: outcome.match };
      }),
    leaveDoubleDateGroup: (_p, { groupId }, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        const id = assertUuid(groupId, "group id");
        await ctx.db.asService(async (q) => {
          const updated = await q.query(`update public.double_date_members set status = 'LEFT' where group_id = $1 and user_id = $2 and status <> 'LEFT' returning group_id`, [id, viewer.id]);
          if (updated.length === 0) throw notFound("That group");
          await q.query(`update public.double_date_groups set status = 'ARCHIVED' where id = $1`, [id]);
        });
        return true;
      }),
  },
};
