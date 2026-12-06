/**
 * Internal models (database row shapes) that GraphQL resolvers pass between
 * parent and child resolvers. GraphQL Code Generator maps schema types to
 * these via `mappers`, so field resolvers are fully typed end to end.
 */
type Ts = Date | string;

export interface ViewerModel {
  id: string;
  email: string;
  phone: string | null;
  email_verified_at: Ts | null;
  phone_verified_at: Ts | null;
  role: "USER" | "MODERATOR" | "ADMIN";
  status: "ACTIVE" | "SUSPENDED" | "BANNED" | "DEACTIVATED" | "PENDING_DELETION";
  status_reason: string | null;
  suspended_until: Ts | null;
  onboarding_completed_at: Ts | null;
  deletion_requested_at: Ts | null;
  created_at: Ts;
}

export interface ProfileModel {
  user_id: string;
  display_name: string;
  bio: string | null;
  gender: "WOMAN" | "MAN" | "NON_BINARY" | "OTHER" | null;
  gender_label: string | null;
  pronouns: string | null;
  city: string | null;
  region: string | null;
  country_code: string;
  occupation: string | null;
  education: string | null;
  energy_levels: number[];
  dating_enabled: boolean;
  friendship_enabled: boolean;
  current_mode: "DATING" | "FRIENDSHIP" | "COMBINED";
  communication_style: "TEXTER" | "CALLER" | "VOICE_NOTES" | "IN_PERSON" | "MIX" | null;
  love_languages: string[];
  core_values: string[];
  favourite_activities: string[];
  lifestyle: Record<string, string>;
  video_intro_path: string | null;
  is_photo_verified: boolean;
  photo_verified_at: Ts | null;
  created_at: Ts;
  updated_at: Ts;
}

export const PROFILE_COLUMNS = `user_id, display_name, bio, gender, gender_label, pronouns, city, region, country_code,
  occupation, education, energy_levels, dating_enabled, friendship_enabled, current_mode, communication_style,
  love_languages, core_values, favourite_activities, lifestyle, video_intro_path,
  is_photo_verified, photo_verified_at, created_at, updated_at`;

export interface PhotoModel {
  id: string;
  user_id: string;
  storage_path: string;
  position: number;
  moderation_status: "PENDING" | "APPROVED" | "REJECTED";
}

export interface InterestModel {
  id: string;
  slug: string;
  name: string;
  category: string;
  icon: string;
}

export interface LoveDnaResultModel {
  user_id: string;
  archetype: string;
  dimensions: Record<string, number>;
  love_languages: string[];
  communication_style: string | null;
  summary: string;
  share_slug: string;
  computed_at: Ts;
}

export interface VibeQuestionModel {
  id: string;
  prompt: string;
  option_a: string;
  option_b: string;
  category: string;
}

export interface DiscoveryCardModel {
  userId: string;
  mode: "DATING" | "FRIENDSHIP";
  availableModes: ("DATING" | "FRIENDSHIP")[];
  reasons: { kind: "INTENTION" | "INTERESTS" | "VALUES" | "LIFESTYLE" | "COMMUNICATION" | "ACTIVITIES" | "LOCATION"; label: string }[];
  sharedInterests: { slug: string; name: string }[];
  score: number;
}

export interface LikeModel {
  id: string;
  mode: "DATING" | "FRIENDSHIP";
  comment: string | null;
  created_at: Ts;
  other_user_id: string;
}

export interface MatchModel {
  id: string;
  user_a: string;
  user_b: string;
  mode: "DATING" | "FRIENDSHIP";
  source: string;
  conversation_id: string | null;
  created_at: Ts;
  ended_at: Ts | null;
}

export interface ConversationModel {
  id: string;
  kind: "MATCH" | "ACTIVITY" | "DOUBLE_DATE" | "CHEMISTRY";
  title: string | null;
  created_at: Ts;
  last_message_at: Ts | null;
  closed_at: Ts | null;
  activity_id: string | null;
  match_id: string | null;
  match_mode: "DATING" | "FRIENDSHIP" | null;
  match_ended_at: Ts | null;
  last_read_at: Ts | null;
}

export interface MessageModel {
  edited_at: Date | string | null;
  reply_to: string | null;
  id: string;
  conversation_id: string;
  sender_id: string;
  kind: "TEXT" | "VOICE" | "IMAGE" | "GIFT" | "SYSTEM" | "CHALLENGE";
  body: string | null;
  media_path: string | null;
  gift_transaction_id: string | null;
  metadata: Record<string, unknown>;
  created_at: Ts;
  deleted_at: Ts | null;
}

export interface ActivityCategoryModel {
  id: string;
  slug: string;
  name: string;
  icon: string;
  tone: string;
}

export interface ActivityModel {
  id: string;
  host_id: string;
  category_id: string;
  title: string;
  description: string;
  starts_at: Ts;
  ends_at: Ts | null;
  area_label: string;
  city: string;
  country_code: string;
  max_participants: number;
  intention: "FRIENDSHIP" | "DATING" | "OPEN";
  status: "OPEN" | "FULL" | "CANCELLED" | "COMPLETED" | "REMOVED";
  conversation_id: string | null;
  cancel_reason: string | null;
  image_path: string | null;
  external_event_id: string | null;
  created_at: Ts;
}

export const ACTIVITY_COLUMNS = `a.id, a.host_id, a.category_id, a.title, a.description, a.starts_at, a.ends_at, a.area_label,
  a.city, a.country_code, a.max_participants, a.intention, a.status, a.conversation_id, a.cancel_reason, a.image_path, a.external_event_id, a.created_at`;

export interface ActivityRequestModel {
  id: string;
  activity_id: string;
  user_id: string;
  status: "PENDING" | "APPROVED" | "DECLINED" | "WITHDRAWN";
  message: string | null;
  created_at: Ts;
}

export interface AdminActivityModel {
  id: string;
  title: string;
  description: string;
  city: string;
  status: string;
  starts_at: Date | string;
  host_id: string;
  participant_count: number;
}

export interface AdminCommunityModel {
  id: string;
  name: string;
  description: string;
  city: string | null;
  created_by: string | null;
  created_at: Date | string;
  member_count: number;
}

export interface AdminPhotoModel {
  id: string;
  user_id: string;
  storage_path: string;
  created_at: Date | string;
}

export interface CommunityModel {
  created_by: string | null;
  conversation_id: string | null;
  created_at: Date | string;
  id: string;
  slug: string;
  name: string;
  description: string;
  city: string | null;
  category_id: string | null;
  member_count: number;
  is_member: boolean;
}

export interface ChemistrySessionModel {
  id: string;
  user_a: string;
  user_b: string;
  stage: "BLIND_INTRO" | "QUESTIONS" | "THIS_OR_THAT" | "VOICE" | "REVEAL" | "CONNECTED" | "ENDED";
  advance_a: boolean;
  advance_b: boolean;
  reveal_a: boolean;
  reveal_b: boolean;
  accept_a: boolean;
  accept_b: boolean;
  match_id: string | null;
  created_at: Ts;
  updated_at: Ts;
}

export interface GiftModel {
  id: string;
  slug: string;
  name: string;
  description: string;
  category: "FREE" | "PREMIUM" | "FRIENDSHIP" | "ACTIVITY";
  is_premium: boolean;
  price_kobo: number | null;
  romantic: boolean;
  icon: string;
  tone: string;
  animation: string;
  weekly_allowance: number;
  active: boolean;
}

export interface GiftTransactionModel {
  id: string;
  sender_id: string;
  recipient_id: string;
  gift_id: string;
  message: string | null;
  show_on_profile: boolean;
  created_at: Ts;
}

export interface MilestoneRow {
  key: string;
  kind: "SYSTEM" | "MUTUAL";
  confirmed_by_a: boolean;
  confirmed_by_b: boolean;
  achieved_at: Ts | null;
}

export interface ProgressRow {
  match_id: string;
  stage: number;
  paused: boolean;
  hidden_by_a: boolean;
  hidden_by_b: boolean;
  relationship_status: string;
  proposed_status: string | null;
  proposed_by: string | null;
  anniversary_on: string | null;
  reminders_enabled: boolean;
}

export interface JourneyModel {
  match: MatchModel;
  progress: ProgressRow;
  milestones: MilestoneRow[];
}

export interface ChallengeModel {
  id: string;
  slug: string;
  title: string;
  description: string;
  audience: string;
  icon: string;
  questions: { key: string; prompt: string; kind: string; options?: string[] }[];
}

export interface ChallengeRunModel {
  id: string;
  challenge_id: string;
  match_id: string | null;
  started_by: string;
  completed_at: Ts | null;
  created_at: Ts;
}

export interface NotificationModel {
  id: string;
  kind: string;
  title: string;
  body: string | null;
  link: string | null;
  read_at: Ts | null;
  created_at: Ts;
}

export interface DoubleDateGroupModel {
  id: string;
  name: string;
  bio: string | null;
  city: string | null;
  status: string;
  created_by: string;
  created_at: Ts;
}

export interface DoubleDateMatchModel {
  id: string;
  group_a: string;
  group_b: string;
  conversation_id: string | null;
  created_at: Ts;
}

export interface AdminUserModel {
  id: string;
  display_name: string | null;
  email: string;
  role: "USER" | "MODERATOR" | "ADMIN";
  status: "ACTIVE" | "SUSPENDED" | "BANNED" | "DEACTIVATED" | "PENDING_DELETION";
  status_reason: string | null;
  is_demo: boolean;
  is_photo_verified: boolean | null;
  reports_against: number;
  photo_strikes: number;
  created_at: Ts;
  last_active_at: Ts | null;
}

export interface AdminReportModel {
  id: string;
  reporter_id: string | null;
  target_user_id: string | null;
  target_kind: "USER" | "MESSAGE" | "ACTIVITY" | "COMPLIMENT" | "COMMUNITY";
  target_id: string;
  reason: "SPAM" | "SCAM" | "HARASSMENT" | "HATE" | "NUDITY" | "UNDERAGE" | "IMPERSONATION" | "VIOLENCE" | "SELF_HARM" | "OFFLINE_SAFETY" | "OTHER";
  details: string | null;
  status: "OPEN" | "IN_REVIEW" | "ACTIONED" | "DISMISSED";
  resolution_note: string | null;
  created_at: Ts;
}

export interface SubscriptionPlanModel {
  id: string;
  code: "FREE" | "PLUS" | "PREMIUM";
  name: string;
  description: string;
  price_kobo: number;
  interval: string;
  features: string[];
  provider_plan_code: string | null;
}

export interface ExternalEventModel {
  id: string;
  provider: string;
  provider_event_id: string;
  title: string;
  description: string | null;
  category_id: string | null;
  image_url: string | null;
  starts_at: Ts;
  ends_at: Ts | null;
  city: string;
  state: string | null;
  venue_name: string | null;
  area_label: string | null;
  is_free: boolean | null;
  price_kobo: string | number | null;
  currency: string;
  event_url: string | null;
  ticket_url: string | null;
  organiser_name: string | null;
  status: "SCHEDULED" | "CANCELLED";
  hidden: boolean;
  hidden_reason: string | null;
  synced_at: Ts;
  verified_at: Ts | null;
  created_at: Ts;
}

export const EVENT_COLUMNS = `e.id, e.provider, e.provider_event_id, e.title, e.description, e.category_id, e.image_url, e.starts_at, e.ends_at, e.city, e.state,
  e.venue_name, e.area_label, e.is_free, e.price_kobo, e.currency, e.event_url, e.ticket_url, e.organiser_name, e.status, e.hidden, e.hidden_reason,
  e.synced_at, e.verified_at, e.created_at`;
