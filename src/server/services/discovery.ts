import "server-only";
import type { ConnectionMode, Intention } from "@/lib/constants";
import type { Database, Queryable } from "@/server/db";
import { distanceKm, type CompatibilityProfile } from "@/server/domain/compatibility";
import { rankCandidates, type RankedCandidate } from "@/server/domain/ranking";
import type { DiscoveryCardModel } from "@/server/graphql/models";

/**
 * Discovery pipeline
 *   1. ELIGIBILITY (SQL): every active, onboarded, public member open to this
 *      mode, except those blocked either way, already liked or matched, or
 *      recently passed. Preferences do not hide anyone.
 *   2. RANKING (TypeScript, src/server/domain/ranking.ts): people who fit both
 *      sides' preferences and intentions come first, then mode-specific weights
 *      and exposure dampening.
 *   3. EXPOSURE LOG: profile_impressions, so the same faces don't repeat.
 */

export interface DiscoveryFilters {
  minAge?: number | null;
  maxAge?: number | null;
  city?: string | null;
  intentions?: Intention[] | null;
  interestIds?: string[] | null;
}

interface ViewerDiscoveryState {
  enabled: boolean;
  discoverable: boolean;
  acceptableIntentions: string[];
  maxDistanceKm: number | null;
}

export async function loadCompatProfiles(q: Queryable, ids: string[]): Promise<Map<string, CompatibilityProfile>> {
  if (ids.length === 0) return new Map();
  const rows = await q.query<{
    user_id: string;
    energy_levels: number[];
    core_values: string[];
    communication_style: CompatibilityProfile["communicationStyle"];
    lifestyle: Record<string, string>;
    favourite_activities: string[];
    city: string | null;
    country_code: string;
    approx_lat: number | null;
    approx_lng: number | null;
    intentions: Intention[] | null;
    interests: { slug: string; name: string }[] | null;
  }>(
    `select p.user_id, p.energy_levels, p.core_values, p.communication_style, p.lifestyle, p.favourite_activities,
            p.city, p.country_code, p.approx_lat, p.approx_lng,
            (select array_agg(di.intention) from public.dating_intentions di where di.user_id = p.user_id) as intentions,
            (select json_agg(json_build_object('slug', i.slug, 'name', i.name)) from public.user_interests ui
               join public.interests i on i.id = ui.interest_id where ui.user_id = p.user_id) as interests
     from public.profiles p where p.user_id = any($1::uuid[])`,
    [ids],
  );
  return new Map(
    rows.map((r) => [
      r.user_id,
      {
        userId: r.user_id,
        intentions: r.intentions ?? [],
        energyLevels: r.energy_levels ?? [],
        interests: r.interests ?? [],
        coreValues: r.core_values ?? [],
        communicationStyle: r.communication_style,
        lifestyle: r.lifestyle ?? {},
        favouriteActivities: r.favourite_activities ?? [],
        city: r.city,
        countryCode: r.country_code,
        lat: r.approx_lat,
        lng: r.approx_lng,
      },
    ]),
  );
}

async function viewerState(q: Queryable, viewerId: string, mode: ConnectionMode): Promise<ViewerDiscoveryState> {
  const row = await q.one<{ enabled: boolean; discoverable: boolean; acceptable_intentions: string[]; max_distance_km: number | null }>(
    `select case when $2 = 'DATING' then p.dating_enabled else p.friendship_enabled end as enabled,
            up.discoverable, up.acceptable_intentions, up.max_distance_km
     from public.profiles p join public.user_preferences up on up.user_id = p.user_id and up.mode = $2
     where p.user_id = $1`,
    [viewerId, mode],
  );
  return {
    enabled: row?.enabled ?? false,
    discoverable: row?.discoverable ?? false,
    acceptableIntentions: row?.acceptable_intentions ?? [],
    maxDistanceKm: row?.max_distance_km ?? null,
  };
}

/** Eligible people, noting whether they fit both sides' age, gender and country preferences. */
async function eligible(q: Queryable, viewerId: string, mode: ConnectionMode, filters: DiscoveryFilters): Promise<{ user_id: string; fits: boolean }[]> {
  const params: unknown[] = [viewerId, mode];
  const extra: string[] = [];
  if (filters.minAge) {
    params.push(filters.minAge);
    extra.push(`date_part('year', age(u.date_of_birth)) >= $${params.length}`);
  }
  if (filters.maxAge) {
    params.push(filters.maxAge);
    extra.push(`date_part('year', age(u.date_of_birth)) <= $${params.length}`);
  }
  if (filters.city) {
    params.push(filters.city.trim().toLowerCase());
    extra.push(`lower(p.city) = $${params.length}`);
  }
  if (filters.intentions?.length) {
    params.push(filters.intentions);
    extra.push(`exists (select 1 from public.dating_intentions di where di.user_id = p.user_id and di.intention = any($${params.length}::text[]))`);
  }
  if (filters.interestIds?.length) {
    params.push(filters.interestIds);
    extra.push(`exists (select 1 from public.user_interests ui where ui.user_id = p.user_id and ui.interest_id = any($${params.length}::uuid[]))`);
  }

  return q.query<{ user_id: string; fits: boolean }>(
    `with me as (
       select u.id, date_part('year', age(u.date_of_birth))::int as age, p.gender, p.country_code,
              up.min_age, up.max_age, up.genders, up.same_country_only
       from public.users u join public.profiles p on p.user_id = u.id
       join public.user_preferences up on up.user_id = u.id and up.mode = $2
       where u.id = $1
     )
     select p.user_id,
       coalesce(
         date_part('year', age(u.date_of_birth)) between me.min_age and me.max_age
         and me.age between up.min_age and up.max_age
         and (cardinality(me.genders) = 0 or p.gender = any(me.genders))
         and (cardinality(up.genders) = 0 or me.gender = any(up.genders))
         and (not me.same_country_only or p.country_code = me.country_code)
         and (not up.same_country_only or p.country_code = me.country_code),
         false) as fits
     from me, public.profiles p
     join public.users u on u.id = p.user_id
     join public.user_preferences up on up.user_id = p.user_id and up.mode = $2 and up.discoverable
     left join public.privacy_settings ps on ps.user_id = p.user_id
     where p.user_id <> me.id
       and u.status = 'ACTIVE' and u.deleted_at is null and u.onboarding_completed_at is not null
       and case when $2 = 'DATING' then p.dating_enabled else p.friendship_enabled end
       and coalesce(ps.profile_visibility, 'EVERYONE') = 'EVERYONE'
       and not exists (select 1 from public.blocks b where (b.blocker_id = me.id and b.blocked_id = p.user_id) or (b.blocker_id = p.user_id and b.blocked_id = me.id))
       and not exists (select 1 from public.likes l where l.from_user = me.id and l.to_user = p.user_id) -- asked already, either kind
       and not exists (select 1 from public.passes pa where pa.from_user = me.id and pa.to_user = p.user_id and pa.mode = $2 and pa.expires_at > now())
       and not exists (select 1 from public.matches m where m.user_a = least(me.id, p.user_id) and m.user_b = greatest(me.id, p.user_id) and m.ended_at is null) -- already connected in any mode
       ${extra.map((c) => `and ${c}`).join("\n       ")}
     order by u.last_active_at desc nulls last
     limit 250`,
    params,
  );
}

export interface ModeDiscovery {
  ranked: RankedCandidate[];
  notice: string | null;
}

export async function discoverForMode(
  db: Database,
  viewerId: string,
  mode: ConnectionMode,
  opts: { limit: number; filters?: DiscoveryFilters },
): Promise<ModeDiscovery> {
  return db.asService(async (q) => {
    const state = await viewerState(q, viewerId, mode);
    if (!state.enabled) {
      return { ranked: [], notice: mode === "DATING" ? "Dating mode is switched off in your profile." : "Friendship & activity mode is switched off in your profile." };
    }
    const found = await eligible(q, viewerId, mode, opts.filters ?? {});
    const ids = found.map((r) => r.user_id);
    const fits = new Set(found.filter((r) => r.fits).map((r) => r.user_id));
    if (ids.length === 0) return { ranked: [], notice: null };

    const profiles = await loadCompatProfiles(q, [viewerId, ...ids]);
    const viewer = profiles.get(viewerId);
    if (!viewer) return { ranked: [], notice: null };

    const impressions = await q.query<{ candidate_id: string; times_shown: number }>(
      `select candidate_id, times_shown from public.profile_impressions
       where viewer_id = $1 and mode = $2 and last_shown_at > now() - interval '7 days'`,
      [viewerId, mode],
    );
    const shown = new Map(impressions.map((r) => [r.candidate_id, r.times_shown]));
    const popularity = await q.query<{ to_user: string; n: number }>(
      `select to_user, count(*)::int as n from public.likes where to_user = any($1::uuid[]) and created_at > now() - interval '24 hours' group by to_user`,
      [ids],
    );
    const likes24 = new Map(popularity.map((r) => [r.to_user, r.n]));

    const nearEnough = (p: CompatibilityProfile) => {
      if (!state.maxDistanceKm || viewer.lat === null || viewer.lng === null || p.lat === null || p.lng === null) return true;
      return distanceKm(viewer.lat, viewer.lng, p.lat, p.lng) <= state.maxDistanceKm;
    };
    const candidates = ids
      .map((id) => profiles.get(id))
      .filter((p): p is CompatibilityProfile => Boolean(p))
      .map((p) => ({
        profile: p,
        fitsPreferences: fits.has(p.userId) && nearEnough(p),
        timesShownRecently: shown.get(p.userId) ?? 0,
        likesReceived24h: likes24.get(p.userId) ?? 0,
      }));

    const ranked = rankCandidates(mode, viewer, candidates, { limit: opts.limit, acceptableIntentions: state.acceptableIntentions });
    return { ranked, notice: state.discoverable ? null : "You're hidden from discovery in this mode, but you can still browse." };
  });
}

export function strengthLabel(score: number): string {
  if (score >= 0.7) return "Strong overlap";
  if (score >= 0.5) return "Good overlap";
  return "Something new";
}

export function toCard(r: RankedCandidate, availableModes: ConnectionMode[]): DiscoveryCardModel {
  return {
    userId: r.userId,
    mode: r.mode,
    availableModes,
    reasons: r.compatibility.reasons,
    sharedInterests: r.compatibility.sharedInterests,
    score: r.compatibility.score,
  };
}

/** Combined discovery: both modes, de-duplicated; one card per person listing every open mode. */
export function mergeModes(dating: RankedCandidate[], friendship: RankedCandidate[], limit: number): DiscoveryCardModel[] {
  const byUser = new Map<string, { best: RankedCandidate; modes: Set<ConnectionMode> }>();
  for (const r of [...dating, ...friendship]) {
    const existing = byUser.get(r.userId);
    if (!existing) byUser.set(r.userId, { best: r, modes: new Set([r.mode]) });
    else {
      existing.modes.add(r.mode);
      if (r.rankScore > existing.best.rankScore) existing.best = r;
    }
  }
  return [...byUser.values()]
    .sort((a, b) => b.best.rankScore - a.best.rankScore)
    .slice(0, limit)
    .map(({ best, modes }) => toCard(best, [...modes].sort()));
}

/**
 * What the viewer can ask for on each card: every kind of connection both people
 * are open to, whichever tab the card is shown in.
 */
export async function withOpenModes(db: Database, viewerId: string, cards: DiscoveryCardModel[]): Promise<DiscoveryCardModel[]> {
  if (cards.length === 0) return cards;
  const rows = await db.asService((q) =>
    q.query<{ user_id: string; mode: ConnectionMode }>(
      `select p.user_id, up.mode from public.profiles p
       join public.user_preferences up on up.user_id = p.user_id and up.discoverable
       join public.profiles me on me.user_id = $1
       where p.user_id = any($2::uuid[])
         and ((up.mode = 'DATING' and p.dating_enabled and me.dating_enabled)
           or (up.mode = 'FRIENDSHIP' and p.friendship_enabled and me.friendship_enabled))
       order by up.mode`,
      [viewerId, cards.map((c) => c.userId)],
    ),
  );
  return cards.map((c) => {
    const modes = rows.filter((r) => r.user_id === c.userId).map((r) => r.mode);
    return modes.length ? { ...c, availableModes: modes } : c;
  });
}

export async function recordImpressions(db: Database, viewerId: string, cards: DiscoveryCardModel[]): Promise<void> {
  if (cards.length === 0) return;
  await db.asService(async (q) => {
    for (const c of cards) {
      await q.query(
        `insert into public.profile_impressions (viewer_id, candidate_id, mode) values ($1, $2, $3)
         on conflict (viewer_id, candidate_id, mode) do update set
           times_shown = case when public.profile_impressions.last_shown_at < now() - interval '7 days' then 1 else public.profile_impressions.times_shown + 1 end,
           last_shown_at = now()`,
        [viewerId, c.userId, c.mode],
      );
    }
  });
}
