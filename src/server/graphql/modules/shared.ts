import { formatKobo } from "@/server/domain/gifts";
import type { GraphQLContext } from "../context";
import type { DiscoveryPreferences, PrivacySettings, SubscriptionStatus } from "../generated/resolvers-types";
import type { SubscriptionPlanModel } from "../models";

/** Shared row → GraphQL mappers and loaders used by several modules. */

interface PrivacyRow {
  profile_visibility: PrivacySettings["profileVisibility"];
  show_age: boolean;
  show_birthday: boolean;
  show_city: boolean;
  show_received_gifts: boolean;
  vibe_answers_visibility: PrivacySettings["vibeAnswersVisibility"];
  love_dna_visibility: PrivacySettings["loveDnaVisibility"];
  allow_gifts_from: PrivacySettings["allowGiftsFrom"];
  allow_compliments: boolean;
  streaks_enabled: boolean;
  read_receipts: boolean;
  show_online_status: boolean;
  share_love_dna_publicly: boolean;
  analytics_consent: boolean;
}

export const PRIVACY_COLUMNS = `profile_visibility, show_age, show_birthday, show_city, show_received_gifts, vibe_answers_visibility,
  love_dna_visibility, allow_gifts_from, allow_compliments, streaks_enabled, read_receipts, show_online_status,
  share_love_dna_publicly, analytics_consent`;

export function mapPrivacy(r: PrivacyRow): PrivacySettings {
  return {
    profileVisibility: r.profile_visibility,
    showAge: r.show_age,
    showBirthday: r.show_birthday,
    showCity: r.show_city,
    showReceivedGifts: r.show_received_gifts,
    vibeAnswersVisibility: r.vibe_answers_visibility,
    loveDnaVisibility: r.love_dna_visibility,
    allowGiftsFrom: r.allow_gifts_from,
    allowCompliments: r.allow_compliments,
    streaksEnabled: r.streaks_enabled,
    readReceipts: r.read_receipts,
    showOnlineStatus: r.show_online_status,
    shareLoveDnaPublicly: r.share_love_dna_publicly,
    analyticsConsent: r.analytics_consent,
  };
}

export async function loadPrivacy(ctx: GraphQLContext, userId: string): Promise<PrivacySettings> {
  const row = await ctx.db.asUser(userId, (q) => q.one<PrivacyRow & Record<string, unknown>>(`select ${PRIVACY_COLUMNS} from public.privacy_settings where user_id = $1`, [userId]));
  if (!row) throw new Error("Privacy settings missing");
  return mapPrivacy(row);
}

interface PreferenceRow {
  mode: DiscoveryPreferences["mode"];
  discoverable: boolean;
  min_age: number;
  max_age: number;
  genders: DiscoveryPreferences["genders"];
  max_distance_km: number | null;
  same_country_only: boolean;
  acceptable_intentions: DiscoveryPreferences["acceptableIntentions"];
}

export function mapPreference(r: PreferenceRow): DiscoveryPreferences {
  return {
    mode: r.mode,
    discoverable: r.discoverable,
    minAge: r.min_age,
    maxAge: r.max_age,
    genders: r.genders,
    maxDistanceKm: r.max_distance_km,
    sameCountryOnly: r.same_country_only,
    acceptableIntentions: r.acceptable_intentions,
  };
}

export async function loadPreferences(ctx: GraphQLContext, userId: string): Promise<DiscoveryPreferences[]> {
  const rows = await ctx.db.asUser(userId, (q) =>
    q.query<PreferenceRow & Record<string, unknown>>(
      `select mode, discoverable, min_age, max_age, genders, max_distance_km, same_country_only, acceptable_intentions
       from public.user_preferences where user_id = $1 order by mode`,
      [userId],
    ),
  );
  return rows.map(mapPreference);
}

export const PLAN_COLUMNS = `id, code, name, description, price_kobo, interval, features, provider_plan_code`;

export async function loadSubscriptionStatus(
  ctx: GraphQLContext,
  userId: string,
): Promise<Omit<SubscriptionStatus, "plan"> & { plan: SubscriptionPlanModel }> {
  const row = await ctx.db.asService((q) =>
    q.one<SubscriptionPlanModel & { status: string; current_period_end: Date | null }>(
      `select p.id, p.code, p.name, p.description, p.price_kobo, p.interval, p.features, p.provider_plan_code, s.status, s.current_period_end
       from public.subscriptions s join public.subscription_plans p on p.id = s.plan_id
       where s.user_id = $1 and s.status = 'ACTIVE' and (s.current_period_end is null or s.current_period_end > now()) order by s.created_at desc limit 1`,
      [userId],
    ),
  );
  if (row) {
    const { status, current_period_end, ...plan } = row;
    return { plan, status, currentPeriodEnd: current_period_end, isPaid: plan.price_kobo > 0 };
  }
  const free = await ctx.db.asService((q) => q.one<SubscriptionPlanModel>(`select ${PLAN_COLUMNS} from public.subscription_plans where code = 'FREE'`));
  return { plan: free!, status: "ACTIVE", currentPeriodEnd: null, isPaid: false };
}

export function priceLabel(kobo: number, interval: string): string {
  if (kobo === 0) return "Free";
  return `${formatKobo(kobo)}${interval === "MONTHLY" ? "/month" : interval === "YEARLY" ? "/year" : ""}`;
}
