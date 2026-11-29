import { momentInputSchema } from "@/lib/validation";
import { screenText } from "@/server/domain/moderation";
import { notify, publishNotificationsSince } from "@/server/services/activityLog";
import { aiFlagsText } from "@/server/services/ai";
import { confirmUpload, mediaUrl } from "@/server/services/storage";
import { requireOnboarded, requireViewer, type GraphQLContext } from "../context";
import { badInput, guard, notFound } from "../errors";
import type { Reaction, Resolvers } from "../generated/resolvers-types";
import type { ActivityModel, CommentModel, MomentModel } from "../models";
import { ACTIVITY_COLUMNS } from "../models";
import { enforce } from "../rateLimit";
import { assertUuid, clampFirst, decodeCursor, paginate, parseInput } from "../util";
import { createReport } from "./safety.resolvers";

const MOMENT_COLUMNS = `id, author_id, kind, body, media_path, poll_options, activity_id, visibility, is_story, expires_at, created_at`;

async function loadMoment(ctx: GraphQLContext, id: string): Promise<MomentModel> {
  const viewer = requireViewer(ctx);
  const m = await ctx.db.asUser(viewer.id, (q) => q.one<MomentModel>(`select ${MOMENT_COLUMNS} from public.moments where id = $1`, [assertUuid(id, "moment id")]));
  if (!m) throw notFound("That moment");
  ctx.loaders.momentStats.clear(m.id);
  return m;
}

export const momentResolvers: Resolvers = {
  Moment: {
    author: (m, _a, ctx) => ctx.loaders.profile.load(m.author_id),
    mediaUrl: (m) => mediaUrl(m.media_path),
    pollOptions: async (m, _a, ctx) => {
      if (!m.poll_options) return null;
      const stats = await ctx.loaders.momentStats.load(m.id);
      return m.poll_options.map((label, index) => ({ index, label, votes: stats.votes[index] ?? 0 }));
    },
    myVote: async (m, _a, ctx) => (await ctx.loaders.momentStats.load(m.id)).myVote,
    activity: async (m, _a, ctx) => {
      if (!m.activity_id || !ctx.viewer) return null;
      return ctx.db.asUser(ctx.viewer.id, (q) => q.one<ActivityModel>(`select ${ACTIVITY_COLUMNS} from public.activities a where a.id = $1`, [m.activity_id]));
    },
    isStory: (m) => m.is_story,
    expiresAt: (m) => m.expires_at,
    createdAt: (m) => m.created_at,
    reactionCounts: async (m, _a, ctx) => (await ctx.loaders.momentStats.load(m.id)).reactions.map((r) => ({ reaction: r.reaction as Reaction, count: r.count })),
    myReaction: async (m, _a, ctx) => ((await ctx.loaders.momentStats.load(m.id)).myReaction as Reaction | null) ?? null,
    commentCount: async (m, _a, ctx) => (await ctx.loaders.momentStats.load(m.id)).commentCount,
    comments: async (m, { first }, ctx) => {
      const viewer = requireViewer(ctx);
      return ctx.db.asUser(viewer.id, (q) =>
        q.query<CommentModel>(
          `select id, moment_id, author_id, parent_id, body, created_at from public.moment_comments
           where moment_id = $1 and deleted_at is null order by created_at limit $2`,
          [m.id, clampFirst(first, 20, 50)],
        ),
      );
    },
    isMine: (m, _a, ctx) => m.author_id === ctx.viewer?.id,
  },

  MomentComment: {
    author: (c, _a, ctx) => ctx.loaders.profile.load(c.author_id),
    isMine: (c, _a, ctx) => c.author_id === ctx.viewer?.id,
    parentId: (c) => c.parent_id,
    createdAt: (c) => c.created_at,
  },

  Query: {
    moments: (_p, { scope, first, after }, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        const n = clampFirst(first, 15);
        const cursor = decodeCursor(after);
        const scopeSql =
          scope === "MINE"
            ? "author_id = auth.uid()"
            : scope === "CONNECTIONS"
              ? "public.has_relationship(auth.uid(), author_id) and author_id <> auth.uid()"
              : "true";
        const rows = await ctx.db.asUser(viewer.id, (q) =>
          q.query<MomentModel & { created_at: Date }>(
            `select ${MOMENT_COLUMNS} from public.moments
             where not is_story and deleted_at is null and ${scopeSql}
               and ($1::timestamptz is null or (created_at, id) < ($1::timestamptz, $2::uuid))
             order by created_at desc, id desc limit $3`,
            [cursor?.createdAt ?? null, cursor?.id ?? null, n + 1],
          ),
        );
        return paginate(rows, n);
      }),
    moment: (_p, { id }, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        return ctx.db.asUser(viewer.id, (q) => q.one<MomentModel>(`select ${MOMENT_COLUMNS} from public.moments where id = $1`, [assertUuid(id, "moment id")]));
      }),
    stories: (_p, _a, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        return ctx.db.asUser(viewer.id, (q) =>
          q.query<MomentModel>(
            `select ${MOMENT_COLUMNS} from public.moments where is_story and deleted_at is null and expires_at > now() order by created_at desc limit 30`,
          ),
        );
      }),
  },

  Mutation: {
    createMoment: (_p, { input }, ctx) =>
      guard(async () => {
        const viewer = requireOnboarded(ctx);
        enforce("moment", viewer.id);
        const v = parseInput(momentInputSchema, { ...input, isStory: input.isStory ?? false });
        if (v.body) {
          if (screenText(v.body).verdict === "BLOCK") throw badInput("That post looks like spam, so it wasn't shared.");
          if (await aiFlagsText(v.body)) throw badInput("That post may break our community guidelines, so it wasn't shared.");
        }
        let mediaPath: string | null = null;
        if (["IMAGE", "VIDEO", "VOICE"].includes(v.kind)) {
          if (!v.uploadToken) throw badInput("Attach a file for this kind of moment.");
          mediaPath = (await confirmUpload(v.uploadToken, viewer.id, ["MOMENT_MEDIA", "VOICE_INTRO"])).path;
        }
        if (v.kind === "ACTIVITY") {
          if (!v.activityId) throw badInput("Choose the activity you're sharing.");
          const ok = await ctx.db.asService((q) =>
            q.one(`select 1 from public.activity_participants where activity_id = $1 and user_id = $2 and left_at is null`, [v.activityId, viewer.id]),
          );
          if (!ok) throw badInput("You can only share activities you're part of.");
        }
        const row = await ctx.db.asUser(viewer.id, (q) =>
          q.one<MomentModel>(
            `insert into public.moments (author_id, kind, body, media_path, poll_options, activity_id, visibility, is_story, expires_at)
             values ($1, $2, $3, $4, $5::jsonb, $6, $7, $8, case when $8 then now() + interval '24 hours' else null end)
             returning ${MOMENT_COLUMNS}`,
            [viewer.id, v.kind, v.body ?? null, mediaPath, v.kind === "POLL" ? JSON.stringify(v.pollOptions) : null, v.activityId ?? null, v.visibility, v.isStory],
          ),
        );
        return row!;
      }),

    deleteMoment: (_p, { momentId }, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        const rows = await ctx.db.asUser(viewer.id, (q) =>
          q.query(`update public.moments set deleted_at = now() where id = $1 and author_id = auth.uid() and deleted_at is null returning id`, [assertUuid(momentId, "moment id")]),
        );
        if (rows.length === 0) throw notFound("That moment");
        return true;
      }),

    reactToMoment: (_p, { momentId, reaction }, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        const m = await loadMoment(ctx, momentId);
        await ctx.db.asUser(viewer.id, (q) =>
          reaction
            ? q.query(
                `insert into public.moment_reactions (moment_id, user_id, reaction) values ($1, $2, $3)
                 on conflict (moment_id, user_id) do update set reaction = excluded.reaction, created_at = now()`,
                [m.id, viewer.id, reaction],
              )
            : q.query(`delete from public.moment_reactions where moment_id = $1 and user_id = $2`, [m.id, viewer.id]),
        );
        ctx.loaders.momentStats.clear(m.id);
        return m;
      }),

    commentOnMoment: (_p, { momentId, body, parentId }, ctx) =>
      guard(async () => {
        const viewer = requireOnboarded(ctx);
        enforce("comment", viewer.id);
        const text = body.trim();
        if (!text || text.length > 500) throw badInput("Comments can be up to 500 characters.");
        if (screenText(text).verdict === "BLOCK") throw badInput("That comment looks like spam.");
        const m = await loadMoment(ctx, momentId);
        const since = new Date(Date.now() - 1000);
        const comment = await ctx.db.asUser(viewer.id, (q) =>
          q.one<CommentModel>(
            `insert into public.moment_comments (moment_id, author_id, parent_id, body) values ($1, $2, $3, $4)
             returning id, moment_id, author_id, parent_id, body, created_at`,
            [m.id, viewer.id, parentId ? assertUuid(parentId, "comment id") : null, text],
          ),
        );
        if (m.author_id !== viewer.id) {
          await ctx.db.asService(async (q) => {
            const name = (await q.one<{ display_name: string }>(`select display_name from public.profiles where user_id = $1`, [viewer.id]))?.display_name ?? "Someone";
            await notify(q, { userId: m.author_id, kind: "MOMENT_COMMENT", title: `${name} commented on your moment`, body: text.slice(0, 120), link: `/app/moments?focus=${m.id}` });
          });
          await publishNotificationsSince(ctx.db, ctx.pubsub, [m.author_id], since);
        }
        return comment!;
      }),

    deleteComment: (_p, { commentId }, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        const rows = await ctx.db.asUser(viewer.id, (q) =>
          q.query(`update public.moment_comments set deleted_at = now() where id = $1 and author_id = auth.uid() and deleted_at is null returning id`, [assertUuid(commentId, "comment id")]),
        );
        if (rows.length === 0) throw notFound("That comment");
        return true;
      }),

    voteInPoll: (_p, { momentId, optionIndex }, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        const m = await loadMoment(ctx, momentId);
        if (m.kind !== "POLL" || !m.poll_options) throw badInput("That moment isn't a poll.");
        if (!Number.isInteger(optionIndex) || optionIndex < 0 || optionIndex >= m.poll_options.length) throw badInput("Pick one of the poll options.");
        await ctx.db.asUser(viewer.id, (q) =>
          q.query(`insert into public.moment_poll_votes (moment_id, user_id, option_index) values ($1, $2, $3) on conflict (moment_id, user_id) do update set option_index = excluded.option_index`, [
            m.id,
            viewer.id,
            optionIndex,
          ]),
        );
        ctx.loaders.momentStats.clear(m.id);
        return m;
      }),

    reportMoment: (_p, { momentId, reason, details }, ctx) =>
      guard(async () => {
        const m = await loadMoment(ctx, momentId);
        return createReport(ctx, { targetKind: "MOMENT", targetId: m.id, targetUserId: m.author_id, reason, details });
      }),
  },
};
