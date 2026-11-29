import { randomUUID } from "node:crypto";
import { communitySchema } from "@/lib/validation";
import { screenText } from "@/server/domain/moderation";
import type { Queryable } from "@/server/db";
import { audit } from "@/server/services/activityLog";
import { requireOnboarded, requireViewer, type GraphQLContext } from "../context";
import { badInput, forbidden, guard, notFound } from "../errors";
import type { Resolvers } from "../generated/resolvers-types";
import type { CommunityModel } from "../models";
import { enforce } from "../rateLimit";
import { assertUuid, parseInput } from "../util";
import { createReport } from "./safety.resolvers";

/** Communities are created by members. Joining one also joins its group chat. */

const SELECT = `select c.id, c.slug, c.name, c.description, c.city, c.category_id, c.created_by, c.conversation_id, c.created_at,
    (select count(*)::int from public.community_members m where m.community_id = c.id) as member_count,
    exists (select 1 from public.community_members m where m.community_id = c.id and m.user_id = auth.uid()) as is_member
  from public.communities c`;

async function load(ctx: GraphQLContext, id: string): Promise<CommunityModel> {
  const viewer = requireViewer(ctx);
  const row = await ctx.db.asUser(viewer.id, (q) => q.one<CommunityModel>(`${SELECT} where c.id = $1`, [assertUuid(id, "community id")]));
  if (!row) throw notFound("That community");
  return row;
}

async function addToChat(q: Queryable, conversationId: string, userId: string) {
  await q.query(`insert into public.conversation_members (conversation_id, user_id) values ($1, $2) on conflict (conversation_id, user_id) do update set left_at = null`, [
    conversationId,
    userId,
  ]);
}

export async function removeCommunity(q: Queryable, id: string): Promise<void> {
  const row = await q.one<{ conversation_id: string | null }>(`delete from public.communities where id = $1 returning conversation_id`, [id]);
  if (row?.conversation_id) await q.query(`delete from public.conversations where id = $1`, [row.conversation_id]);
}

export const communityResolvers: Resolvers = {
  Community: {
    memberCount: (c) => c.member_count,
    isMember: (c) => c.is_member,
    isMine: (c, _a, ctx) => c.created_by === ctx.viewer?.id,
    conversationId: (c) => (c.is_member ? c.conversation_id : null),
    createdAt: (c) => c.created_at,
    creator: (c, _a, ctx) => (c.created_by ? ctx.loaders.profile.load(c.created_by) : null),
    category: (c, _a, ctx) => (c.category_id ? ctx.loaders.activityCategory.load(c.category_id) : null),
  },

  Query: {
    // The viewer's own state comes first.
    discoverCommunities: (_p, { city }, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        const myCity = city ?? (await ctx.loaders.profile.load(viewer.id))?.city ?? null;
        return ctx.db.asUser(viewer.id, (q) =>
          q.query<CommunityModel>(`${SELECT} order by (lower(c.city) = lower($1)) desc nulls last, c.created_at desc limit 100`, [myCity]),
        );
      }),
  },

  Mutation: {
    createCommunity: (_p, { input }, ctx) =>
      guard(async () => {
        const viewer = requireOnboarded(ctx);
        enforce("activity", viewer.id);
        const v = parseInput(communitySchema, input);
        for (const text of [v.name, v.description]) {
          if (screenText(text).verdict === "BLOCK") throw badInput("That looks like spam. Remove repeated links or contact details.");
        }
        const categoryId = v.categoryId ? assertUuid(v.categoryId, "category id") : null;
        const id = await ctx.db.asService(async (q) => {
          const taken = await q.one(`select 1 from public.communities where lower(name) = lower($1)`, [v.name]);
          if (taken) throw badInput("A community with that name already exists. Join it, or choose another name.");
          const slug = `${v.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "community"}-${randomUUID().slice(0, 8)}`;
          const conv = await q.one<{ id: string }>(`insert into public.conversations (kind, title) values ('COMMUNITY', $1) returning id`, [v.name]);
          const row = await q.one<{ id: string }>(
            `insert into public.communities (slug, name, description, category_id, city, created_by, conversation_id) values ($1, $2, $3, $4, $5, $6, $7) returning id`,
            [slug, v.name, v.description, categoryId, v.city || null, viewer.id, conv!.id],
          );
          await q.query(`insert into public.community_members (community_id, user_id) values ($1, $2)`, [row!.id, viewer.id]);
          await addToChat(q, conv!.id, viewer.id);
          await q.query(`insert into public.messages (conversation_id, sender_id, kind, body) values ($1, $2, 'SYSTEM', $3)`, [
            conv!.id,
            viewer.id,
            "Community chat created. Everyone who joins can talk here.",
          ]);
          await audit(q, { actorId: viewer.id, action: "community.created", targetType: "community", targetId: row!.id });
          return row!.id;
        });
        return load(ctx, id);
      }),

    joinCommunity: (_p, { communityId }, ctx) =>
      guard(async () => {
        const viewer = requireOnboarded(ctx);
        const c = await load(ctx, communityId);
        await ctx.db.asUser(viewer.id, (q) => q.query(`insert into public.community_members (community_id, user_id) values ($1, $2) on conflict do nothing`, [c.id, viewer.id]));
        if (c.conversation_id) await ctx.db.asService((q) => addToChat(q, c.conversation_id!, viewer.id));
        return load(ctx, c.id);
      }),

    leaveCommunity: (_p, { communityId }, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        const c = await load(ctx, communityId);
        await ctx.db.asUser(viewer.id, (q) => q.query(`delete from public.community_members where community_id = $1 and user_id = $2`, [c.id, viewer.id]));
        if (c.conversation_id) {
          await ctx.db.asService((q) => q.query(`update public.conversation_members set left_at = now() where conversation_id = $1 and user_id = $2`, [c.conversation_id, viewer.id]));
        }
        return load(ctx, c.id);
      }),

    deleteCommunity: (_p, { communityId }, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        const c = await load(ctx, communityId);
        if (c.created_by !== viewer.id && viewer.role === "USER") throw forbidden("Only the person who created this community can delete it.");
        await ctx.db.asService(async (q) => {
          await removeCommunity(q, c.id);
          await audit(q, { actorId: viewer.id, action: "community.deleted", targetType: "community", targetId: c.id, metadata: { name: c.name } });
        });
        return true;
      }),

    reportCommunity: (_p, { communityId, reason, details }, ctx) =>
      guard(async () => {
        const c = await load(ctx, communityId);
        return createReport(ctx, { targetKind: "COMMUNITY", targetId: c.id, targetUserId: c.created_by, reason, details });
      }),
  },
};
