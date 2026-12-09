import DataLoader from "dataloader";
import type { Database, Queryable } from "@/server/db";
import type {
  ActivityCategoryModel,
  GiftModel,
  InterestModel,
  LoveDnaResultModel,
  MessageModel,
  PhotoModel,
  ProfileModel,
} from "./models";
import { PROFILE_COLUMNS } from "./models";

/**
 * Per-request DataLoaders: batch and cache lookups so a list of N items costs
 * one query per field, not N (no N+1). Profile-scoped loaders run AS THE
 * VIEWER, so Row Level Security decides what each person can see.
 */

export interface PublicFacts {
  user_id: string;
  age: number;
  status: string;
  last_active_at: Date | string | null;
  show_age: boolean;
  show_birthday: boolean;
  /** Day and month only, e.g. "14 March". */
  birthday: string;
  show_city: boolean;
  show_online_status: boolean;
  show_received_gifts: boolean;
}

function groupBy<T>(rows: T[], key: keyof T): Map<string, T[]> {
  const map = new Map<string, T[]>();
  for (const r of rows) {
    const k = String(r[key]);
    const list = map.get(k);
    if (list) list.push(r);
    else map.set(k, [r]);
  }
  return map;
}

export function createLoaders(db: Database, viewerId: string | null) {
  const asViewer = <T>(fn: (q: Queryable) => Promise<T>, empty: T): Promise<T> =>
    viewerId ? db.asUser(viewerId, fn) : Promise.resolve(empty);

  const many = <T,>(sql: string, key: keyof T) =>
    new DataLoader<string, T[]>(async (ids) => {
      const rows = await asViewer((q) => q.query<T>(sql, [ids]), [] as T[]);
      const grouped = groupBy(rows, key);
      return ids.map((id) => grouped.get(id) ?? []);
    });

  return {
    profile: new DataLoader<string, ProfileModel | null>(async (ids) => {
      const rows = await asViewer(
        (q) => q.query<ProfileModel>(`select ${PROFILE_COLUMNS} from public.profiles where user_id = any($1::uuid[])`, [ids]),
        [] as ProfileModel[],
      );
      const map = new Map(rows.map((r) => [r.user_id, r]));
      return ids.map((id) => map.get(id) ?? null);
    }),

    /** Mood, frame and voice hello: shown on a profile once the profile itself was visible to the viewer. */
    profileExtras: new DataLoader<string, { frame: string | null; mood: string | null; mood_set_at: Date | null; voice: string | null; cover: string | null }>(async (ids) => {
      const rows = await db.asService((q) =>
        q.query<{ user_id: string; frame: string | null; mood: string | null; mood_set_at: Date | null; voice: string | null; cover: string | null }>(
          `select user_id, frame, mood, mood_set_at, voice_intro_path as voice, cover_path as cover from public.profiles where user_id = any($1::uuid[])`,
          [ids],
        ),
      );
      const map = new Map(rows.map((r) => [r.user_id, r]));
      return ids.map((id) => map.get(id) ?? { frame: null, mood: null, mood_set_at: null, voice: null, cover: null });
    }),

    /** Non-sensitive facts (age, flags), only exposed after `profile` confirmed visibility. */
    publicFacts: new DataLoader<string, PublicFacts | null>(async (ids) => {
      const rows = await db.asService((q) =>
        q.query<PublicFacts>(
          `select u.id as user_id, date_part('year', age(u.date_of_birth))::int as age, u.status, u.last_active_at,
                  coalesce(ps.show_age, true) as show_age, coalesce(ps.show_birthday, false) as show_birthday,
                  trim(to_char(u.date_of_birth, 'FMDD FMMonth')) as birthday, coalesce(ps.show_city, true) as show_city,
                  coalesce(ps.show_online_status, true) as show_online_status, coalesce(ps.show_received_gifts, false) as show_received_gifts
           from public.users u left join public.privacy_settings ps on ps.user_id = u.id
           where u.id = any($1::uuid[])`,
          [ids],
        ),
      );
      const map = new Map(rows.map((r) => [r.user_id, r]));
      return ids.map((id) => map.get(id) ?? null);
    }),

    /** The public totals on a profile: likes and gifts received. */
    profileTallies: new DataLoader<string, { likes: number; gifts: number; likedByViewer: boolean }>(async (ids) => {
      const rows = await db.asService((q) =>
        q.query<{ id: string; likes: number; gifts: number; liked: boolean }>(
          `select u.id,
                  (select count(*)::int from public.profile_likes l where l.profile_id = u.id) as likes,
                  (select count(*)::int from public.gift_transactions g where g.recipient_id = u.id) as gifts,
                  exists (select 1 from public.profile_likes l where l.profile_id = u.id and l.liker_id = $2::uuid) as liked
           from public.users u where u.id = any($1::uuid[])`,
          [ids, viewerId],
        ),
      );
      const map = new Map(rows.map((r) => [r.id, { likes: r.likes, gifts: r.gifts, likedByViewer: r.liked }]));
      return ids.map((id) => map.get(id) ?? { likes: 0, gifts: 0, likedByViewer: false });
    }),

    photos: many<PhotoModel>(
      `select id, user_id, storage_path, position, moderation_status from public.profile_photos
       where user_id = any($1::uuid[]) and deleted_at is null order by position, created_at`,
      "user_id",
    ),

    interests: many<InterestModel & { user_id: string }>(
      `select ui.user_id, i.id, i.slug, i.name, i.category, i.icon from public.user_interests ui
       join public.interests i on i.id = ui.interest_id where ui.user_id = any($1::uuid[]) order by i.name`,
      "user_id",
    ),

    intentions: many<{ user_id: string; intention: string }>(
      `select user_id, intention from public.dating_intentions where user_id = any($1::uuid[]) order by created_at`,
      "user_id",
    ),

    prompts: many<{ user_id: string; prompt_key: string; answer: string }>(
      `select user_id, prompt_key, answer from public.profile_prompts where user_id = any($1::uuid[]) order by position`,
      "user_id",
    ),

    badges: many<{ user_id: string; badge_key: string; awarded_at: Date }>(
      `select user_id, badge_key, awarded_at from public.user_badges where user_id = any($1::uuid[]) order by awarded_at`,
      "user_id",
    ),

    loveDna: new DataLoader<string, LoveDnaResultModel | null>(async (ids) => {
      const rows = await asViewer(
        (q) =>
          q.query<LoveDnaResultModel>(
            `select user_id, archetype, dimensions, love_languages, communication_style, summary, share_slug, computed_at
             from public.love_dna_results where user_id = any($1::uuid[])`,
            [ids],
          ),
        [] as LoveDnaResultModel[],
      );
      const map = new Map(rows.map((r) => [r.user_id, r]));
      return ids.map((id) => map.get(id) ?? null);
    }),

    activityCategory: new DataLoader<string, ActivityCategoryModel | null>(async (ids) => {
      const rows = await db.asService((q) =>
        q.query<ActivityCategoryModel>(`select id, slug, name, icon, tone from public.activity_categories where id = any($1::uuid[])`, [ids]),
      );
      const map = new Map(rows.map((r) => [r.id, r]));
      return ids.map((id) => map.get(id) ?? null);
    }),

    gift: new DataLoader<string, GiftModel | null>(async (ids) => {
      const rows = await db.asService((q) =>
        q.query<GiftModel>(
          `select id, slug, name, description, category, is_premium, price_kobo, romantic, icon, tone, animation, weekly_allowance, active
           from public.gifts where id = any($1::uuid[])`,
          [ids],
        ),
      );
      const map = new Map(rows.map((r) => [r.id, r]));
      return ids.map((id) => map.get(id) ?? null);
    }),

    activityParticipantCount: new DataLoader<string, number>(async (ids) => {
      const rows = await db.asService((q) =>
        q.query<{ activity_id: string; n: number }>(
          `select activity_id, count(*)::int as n from public.activity_participants
           where activity_id = any($1::uuid[]) and left_at is null group by activity_id`,
          [ids],
        ),
      );
      const map = new Map(rows.map((r) => [r.activity_id, r.n]));
      return ids.map((id) => map.get(id) ?? 0);
    }),

    activityViewerState: new DataLoader<string, { isParticipant: boolean; requestStatus: string | null }>(async (ids) => {
      if (!viewerId) return ids.map(() => ({ isParticipant: false, requestStatus: null }));
      const rows = await db.asService((q) =>
        q.query<{ id: string; participant: boolean; request_status: string | null }>(
          `select a.id,
                  exists (select 1 from public.activity_participants p where p.activity_id = a.id and p.user_id = $2 and p.left_at is null) as participant,
                  (select r.status from public.activity_requests r where r.activity_id = a.id and r.user_id = $2) as request_status
           from public.activities a where a.id = any($1::uuid[])`,
          [ids, viewerId],
        ),
      );
      const map = new Map(rows.map((r) => [r.id, { isParticipant: r.participant, requestStatus: r.request_status }]));
      return ids.map((id) => map.get(id) ?? { isParticipant: false, requestStatus: null });
    }),


    lastMessage: new DataLoader<string, MessageModel | null>(async (ids) => {
      const rows = await asViewer(
        (q) =>
          q.query<MessageModel>(
            `select distinct on (conversation_id) id, conversation_id, sender_id, kind, body, media_path, gift_transaction_id, metadata, created_at, deleted_at
             from public.messages where conversation_id = any($1::uuid[]) order by conversation_id, created_at desc, id desc`,
            [ids],
          ),
        [] as MessageModel[],
      );
      const map = new Map(rows.map((r) => [r.conversation_id, r]));
      return ids.map((id) => map.get(id) ?? null);
    }),

    /** Earliest last_read_at among the OTHER members (null if any of them hides read receipts). */
    othersReadAt: new DataLoader<string, Date | null>(async (ids) => {
      if (!viewerId) return ids.map(() => null);
      const rows = await db.asService((q) =>
        q.query<{ conversation_id: string; read_at: Date | null; hidden: boolean }>(
          `select cm.conversation_id, min(cm.last_read_at) as read_at, bool_or(not coalesce(ps.read_receipts, true)) as hidden
           from public.conversation_members cm left join public.privacy_settings ps on ps.user_id = cm.user_id
           where cm.conversation_id = any($1::uuid[]) and cm.user_id <> $2 and cm.left_at is null
           group by cm.conversation_id`,
          [ids, viewerId],
        ),
      );
      const map = new Map(rows.map((r) => [r.conversation_id, r.hidden ? null : r.read_at]));
      return ids.map((id) => map.get(id) ?? null);
    }),

    unreadCount: new DataLoader<string, number>(async (ids) => {
      const rows = await asViewer(
        (q) =>
          q.query<{ conversation_id: string; n: number }>(
            `select m.conversation_id, count(*)::int as n
             from public.messages m
             join public.conversation_members cm on cm.conversation_id = m.conversation_id and cm.user_id = auth.uid()
             where m.conversation_id = any($1::uuid[]) and m.sender_id <> auth.uid() and m.deleted_at is null
               and m.kind <> 'SYSTEM' and (cm.last_read_at is null or m.created_at > cm.last_read_at)
             group by m.conversation_id`,
            [ids],
          ),
        [] as { conversation_id: string; n: number }[],
      );
      const map = new Map(rows.map((r) => [r.conversation_id, r.n]));
      return ids.map((id) => map.get(id) ?? 0);
    }),
  };
}

export type Loaders = ReturnType<typeof createLoaders>;
