-- =============================================================================
-- SoftLifeMatch — core schema
--
-- Conventions
--   * uuid primary keys (gen_random_uuid(), built into PostgreSQL 13+)
--   * enumerations are text + CHECK constraints whose values equal the GraphQL
--     enum names, so no mapping layer is needed between API and database
--   * created_at / updated_at on mutable tables, maintained by set_updated_at()
--   * soft deletion (deleted_at) where users expect "undo" or moderation review
--   * money is stored as integer minor units (kobo) — never floats
-- =============================================================================

create or replace function public.set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end
$$;

-- -----------------------------------------------------------------------------
-- Accounts
-- -----------------------------------------------------------------------------
create table public.users (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  phone text,
  email_verified_at timestamptz,
  phone_verified_at timestamptz,
  date_of_birth date not null,
  role text not null default 'USER' check (role in ('USER', 'MODERATOR', 'ADMIN')),
  status text not null default 'ACTIVE'
    check (status in ('ACTIVE', 'SUSPENDED', 'BANNED', 'DEACTIVATED', 'PENDING_DELETION')),
  status_reason text,
  suspended_until timestamptz,
  is_demo boolean not null default false,
  onboarding_completed_at timestamptz,
  last_active_at timestamptz,
  country_code text not null default 'NG' check (char_length(country_code) = 2),
  locale text not null default 'en-NG',
  timezone text not null default 'Africa/Lagos',
  deletion_requested_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create unique index users_email_key on public.users (lower(email)) where deleted_at is null;
create unique index users_phone_key on public.users (phone) where phone is not null and deleted_at is null;
create index users_status_idx on public.users (status);
create trigger users_updated_at before update on public.users
  for each row execute function public.set_updated_at();

-- Adults only: enforced in the database, not just the signup form.
create or replace function public.enforce_adult_age() returns trigger
language plpgsql as $$
begin
  if new.date_of_birth > (current_date - interval '18 years')::date then
    raise exception 'SoftLifeMatch is for adults aged 18 and over'
      using errcode = 'check_violation';
  end if;
  return new;
end
$$;
create trigger users_adult_only before insert or update of date_of_birth on public.users
  for each row execute function public.enforce_adult_age();

create table public.profiles (
  user_id uuid primary key references public.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 40),
  bio text check (char_length(bio) <= 500),
  gender text check (gender in ('WOMAN', 'MAN', 'NON_BINARY', 'OTHER')),
  gender_label text check (char_length(gender_label) <= 40),
  pronouns text check (char_length(pronouns) <= 30),
  city text check (char_length(city) <= 80),
  region text check (char_length(region) <= 80),
  country_code text not null default 'NG' check (char_length(country_code) = 2),
  -- Approximate coordinates rounded to ~1 km. Never exposed through the API.
  approx_lat numeric(5, 2),
  approx_lng numeric(5, 2),
  occupation text check (char_length(occupation) <= 80),
  education text check (char_length(education) <= 80),
  energy_levels smallint[] not null default '{}'
    check (energy_levels <@ array[1,2,3,4,5,6,7,8,9,10]::smallint[]),
  dating_enabled boolean not null default false,
  friendship_enabled boolean not null default true,
  current_mode text not null default 'FRIENDSHIP' check (current_mode in ('DATING', 'FRIENDSHIP', 'COMBINED')),
  communication_style text check (communication_style in ('TEXTER', 'CALLER', 'VOICE_NOTES', 'IN_PERSON', 'MIX')),
  love_languages text[] not null default '{}',
  lifestyle jsonb not null default '{}'::jsonb,
  core_values text[] not null default '{}',
  favourite_activities text[] not null default '{}',
  voice_intro_path text,
  video_intro_path text,
  -- Verification columns: writable only by the service role (see grants).
  is_photo_verified boolean not null default false,
  photo_verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index profiles_city_idx on public.profiles (country_code, lower(city));
create index profiles_dating_idx on public.profiles (dating_enabled) where dating_enabled;
create index profiles_friendship_idx on public.profiles (friendship_enabled) where friendship_enabled;
create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

create table public.privacy_settings (
  user_id uuid primary key references public.users (id) on delete cascade,
  profile_visibility text not null default 'EVERYONE' check (profile_visibility in ('EVERYONE', 'CONNECTIONS', 'HIDDEN')),
  show_age boolean not null default true,
  show_city boolean not null default true,
  show_received_gifts boolean not null default false,
  vibe_answers_visibility text not null default 'EVERYONE' check (vibe_answers_visibility in ('EVERYONE', 'CONNECTIONS', 'NOBODY')),
  love_dna_visibility text not null default 'EVERYONE' check (love_dna_visibility in ('EVERYONE', 'CONNECTIONS', 'NOBODY')),
  allow_gifts_from text not null default 'CONNECTIONS' check (allow_gifts_from in ('CONNECTIONS', 'NOBODY')),
  allow_compliments boolean not null default true,
  streaks_enabled boolean not null default true,
  read_receipts boolean not null default true,
  show_online_status boolean not null default true,
  share_love_dna_publicly boolean not null default false,
  analytics_consent boolean not null default false,
  updated_at timestamptz not null default now()
);
create trigger privacy_settings_updated_at before update on public.privacy_settings
  for each row execute function public.set_updated_at();

-- Separate discovery preferences for each mode.
create table public.user_preferences (
  user_id uuid not null references public.users (id) on delete cascade,
  mode text not null check (mode in ('DATING', 'FRIENDSHIP')),
  discoverable boolean not null default true,
  min_age smallint not null default 18 check (min_age >= 18),
  max_age smallint not null default 99 check (max_age <= 120),
  genders text[] not null default '{}',
  max_distance_km integer check (max_distance_km between 1 and 20000),
  same_country_only boolean not null default true,
  acceptable_intentions text[] not null default '{}',
  updated_at timestamptz not null default now(),
  primary key (user_id, mode),
  check (min_age <= max_age)
);
create trigger user_preferences_updated_at before update on public.user_preferences
  for each row execute function public.set_updated_at();

create table public.dating_intentions (
  user_id uuid not null references public.users (id) on delete cascade,
  intention text not null check (intention in ('FRIENDSHIP', 'ACTIVITY_PARTNER', 'CASUAL', 'SLOW_DATING', 'SERIOUS', 'UNCERTAIN')),
  created_at timestamptz not null default now(),
  primary key (user_id, intention)
);

create table public.interests (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  category text not null,
  icon text not null default 'sparkles',
  created_at timestamptz not null default now()
);

create table public.user_interests (
  user_id uuid not null references public.users (id) on delete cascade,
  interest_id uuid not null references public.interests (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, interest_id)
);
create index user_interests_interest_idx on public.user_interests (interest_id);

create table public.profile_photos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  storage_path text not null,
  position smallint not null default 0,
  moderation_status text not null default 'PENDING' check (moderation_status in ('PENDING', 'APPROVED', 'REJECTED')),
  width integer,
  height integer,
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index profile_photos_user_idx on public.profile_photos (user_id, position) where deleted_at is null;

create table public.profile_prompts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  prompt_key text not null,
  answer text not null check (char_length(answer) between 1 and 300),
  position smallint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, prompt_key)
);
create trigger profile_prompts_updated_at before update on public.profile_prompts
  for each row execute function public.set_updated_at();

create table public.user_badges (
  user_id uuid not null references public.users (id) on delete cascade,
  badge_key text not null,
  awarded_at timestamptz not null default now(),
  primary key (user_id, badge_key)
);

create table public.referrals (
  id uuid primary key default gen_random_uuid(),
  referrer_id uuid not null references public.users (id) on delete cascade,
  code text not null unique check (char_length(code) between 4 and 24),
  referred_user_id uuid unique references public.users (id) on delete set null,
  created_at timestamptz not null default now(),
  redeemed_at timestamptz
);
create index referrals_referrer_idx on public.referrals (referrer_id);

-- -----------------------------------------------------------------------------
-- Love DNA
-- -----------------------------------------------------------------------------
create table public.love_dna_questions (
  id uuid primary key default gen_random_uuid(),
  key text not null unique,
  section text not null,
  prompt text not null,
  kind text not null check (kind in ('SINGLE', 'MULTI', 'SCALE')),
  options jsonb not null default '[]'::jsonb,
  position smallint not null,
  active boolean not null default true
);

create table public.love_dna_answers (
  user_id uuid not null references public.users (id) on delete cascade,
  question_id uuid not null references public.love_dna_questions (id) on delete cascade,
  answer jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, question_id)
);

create table public.love_dna_results (
  user_id uuid primary key references public.users (id) on delete cascade,
  archetype text not null,
  dimensions jsonb not null,
  love_languages text[] not null default '{}',
  communication_style text,
  summary text not null,
  share_slug text not null unique,
  computed_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- Vibe Check
-- -----------------------------------------------------------------------------
create table public.vibe_questions (
  id uuid primary key default gen_random_uuid(),
  key text not null unique,
  prompt text not null,
  option_a text not null,
  option_b text not null,
  category text not null,
  active boolean not null default true
);

create table public.vibe_answers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  question_id uuid not null references public.vibe_questions (id) on delete cascade,
  choice text not null check (choice in ('A', 'B')),
  answered_on date not null default current_date,
  created_at timestamptz not null default now(),
  unique (user_id, question_id, answered_on)
);
create index vibe_answers_user_idx on public.vibe_answers (user_id, answered_on desc);
create index vibe_answers_question_idx on public.vibe_answers (question_id);

-- -----------------------------------------------------------------------------
-- Matching
-- -----------------------------------------------------------------------------
create table public.likes (
  id uuid primary key default gen_random_uuid(),
  from_user uuid not null references public.users (id) on delete cascade,
  to_user uuid not null references public.users (id) on delete cascade,
  mode text not null check (mode in ('DATING', 'FRIENDSHIP')),
  comment text check (char_length(comment) <= 200),
  context jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique (from_user, to_user, mode),
  check (from_user <> to_user)
);
create index likes_to_user_idx on public.likes (to_user, mode, created_at desc);

create table public.passes (
  id uuid primary key default gen_random_uuid(),
  from_user uuid not null references public.users (id) on delete cascade,
  to_user uuid not null references public.users (id) on delete cascade,
  mode text not null check (mode in ('DATING', 'FRIENDSHIP')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '60 days'),
  unique (from_user, to_user, mode),
  check (from_user <> to_user)
);

create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('MATCH', 'ACTIVITY', 'DOUBLE_DATE', 'CHEMISTRY')),
  title text,
  created_at timestamptz not null default now(),
  last_message_at timestamptz,
  closed_at timestamptz
);

-- One row per unordered pair and mode: user_a < user_b makes duplicates impossible.
create table public.matches (
  id uuid primary key default gen_random_uuid(),
  user_a uuid not null references public.users (id) on delete cascade,
  user_b uuid not null references public.users (id) on delete cascade,
  mode text not null check (mode in ('DATING', 'FRIENDSHIP')),
  source text not null default 'LIKE' check (source in ('LIKE', 'CHEMISTRY', 'ACTIVITY')),
  conversation_id uuid references public.conversations (id) on delete set null,
  created_at timestamptz not null default now(),
  ended_at timestamptz,
  ended_by uuid references public.users (id) on delete set null,
  end_reason text,
  check (user_a < user_b),
  unique (user_a, user_b, mode)
);
create index matches_user_b_idx on public.matches (user_b) where ended_at is null;
create index matches_user_a_idx on public.matches (user_a) where ended_at is null;

create table public.profile_impressions (
  viewer_id uuid not null references public.users (id) on delete cascade,
  candidate_id uuid not null references public.users (id) on delete cascade,
  mode text not null check (mode in ('DATING', 'FRIENDSHIP')),
  times_shown integer not null default 1,
  last_shown_at timestamptz not null default now(),
  primary key (viewer_id, candidate_id, mode)
);
create index profile_impressions_candidate_idx on public.profile_impressions (candidate_id, last_shown_at desc);

-- -----------------------------------------------------------------------------
-- Activities & communities
-- -----------------------------------------------------------------------------
create table public.activity_categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  icon text not null,
  tone text not null default 'lavender',
  position smallint not null default 0
);

create table public.activities (
  id uuid primary key default gen_random_uuid(),
  host_id uuid not null references public.users (id) on delete cascade,
  category_id uuid not null references public.activity_categories (id),
  title text not null check (char_length(title) between 3 and 80),
  description text not null check (char_length(description) between 10 and 1000),
  starts_at timestamptz not null,
  ends_at timestamptz,
  area_label text not null check (char_length(area_label) between 2 and 120),
  city text not null,
  country_code text not null default 'NG',
  max_participants smallint not null check (max_participants between 2 and 50),
  intention text not null check (intention in ('FRIENDSHIP', 'DATING', 'OPEN')),
  status text not null default 'OPEN' check (status in ('OPEN', 'FULL', 'CANCELLED', 'COMPLETED', 'REMOVED')),
  conversation_id uuid references public.conversations (id) on delete set null,
  cancel_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at is null or ends_at > starts_at)
);
create index activities_discovery_idx on public.activities (status, starts_at) where status in ('OPEN', 'FULL');
create index activities_city_idx on public.activities (country_code, lower(city), starts_at);
create index activities_host_idx on public.activities (host_id);
create trigger activities_updated_at before update on public.activities
  for each row execute function public.set_updated_at();

alter table public.conversations add column activity_id uuid references public.activities (id) on delete cascade;

create table public.activity_requests (
  id uuid primary key default gen_random_uuid(),
  activity_id uuid not null references public.activities (id) on delete cascade,
  user_id uuid not null references public.users (id) on delete cascade,
  message text check (char_length(message) <= 300),
  status text not null default 'PENDING' check (status in ('PENDING', 'APPROVED', 'DECLINED', 'WITHDRAWN')),
  decided_at timestamptz,
  created_at timestamptz not null default now(),
  unique (activity_id, user_id)
);
create index activity_requests_activity_idx on public.activity_requests (activity_id, status);

create table public.activity_participants (
  activity_id uuid not null references public.activities (id) on delete cascade,
  user_id uuid not null references public.users (id) on delete cascade,
  role text not null default 'GUEST' check (role in ('HOST', 'GUEST')),
  joined_at timestamptz not null default now(),
  left_at timestamptz,
  primary key (activity_id, user_id)
);
create index activity_participants_user_idx on public.activity_participants (user_id) where left_at is null;

create table public.communities (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  description text not null,
  category_id uuid references public.activity_categories (id),
  city text,
  created_at timestamptz not null default now()
);

create table public.community_members (
  community_id uuid not null references public.communities (id) on delete cascade,
  user_id uuid not null references public.users (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (community_id, user_id)
);
create index community_members_user_idx on public.community_members (user_id);

-- -----------------------------------------------------------------------------
-- Double dates
-- -----------------------------------------------------------------------------
create table public.double_date_groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 50),
  bio text check (char_length(bio) <= 300),
  city text,
  created_by uuid not null references public.users (id) on delete cascade,
  status text not null default 'FORMING' check (status in ('FORMING', 'ACTIVE', 'ARCHIVED')),
  created_at timestamptz not null default now()
);

create table public.double_date_members (
  group_id uuid not null references public.double_date_groups (id) on delete cascade,
  user_id uuid not null references public.users (id) on delete cascade,
  status text not null default 'INVITED' check (status in ('INVITED', 'ACCEPTED', 'DECLINED', 'LEFT')),
  created_at timestamptz not null default now(),
  primary key (group_id, user_id)
);
create index double_date_members_user_idx on public.double_date_members (user_id);

create table public.double_date_likes (
  from_group uuid not null references public.double_date_groups (id) on delete cascade,
  to_group uuid not null references public.double_date_groups (id) on delete cascade,
  liked_by uuid not null references public.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (from_group, to_group),
  check (from_group <> to_group)
);

create table public.double_date_matches (
  id uuid primary key default gen_random_uuid(),
  group_a uuid not null references public.double_date_groups (id) on delete cascade,
  group_b uuid not null references public.double_date_groups (id) on delete cascade,
  conversation_id uuid references public.conversations (id) on delete set null,
  created_at timestamptz not null default now(),
  check (group_a < group_b),
  unique (group_a, group_b)
);

-- -----------------------------------------------------------------------------
-- Messaging
-- -----------------------------------------------------------------------------
create table public.conversation_members (
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  user_id uuid not null references public.users (id) on delete cascade,
  joined_at timestamptz not null default now(),
  left_at timestamptz,
  muted boolean not null default false,
  last_read_at timestamptz,
  primary key (conversation_id, user_id)
);
create index conversation_members_user_idx on public.conversation_members (user_id) where left_at is null;

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  sender_id uuid not null references public.users (id) on delete cascade,
  kind text not null default 'TEXT' check (kind in ('TEXT', 'VOICE', 'IMAGE', 'GIFT', 'SYSTEM', 'CHALLENGE')),
  body text check (char_length(body) <= 2000),
  media_path text,
  gift_transaction_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  client_id text check (char_length(client_id) <= 64),
  created_at timestamptz not null default now(),
  edited_at timestamptz,
  deleted_at timestamptz,
  unique (sender_id, client_id)
);
create index messages_conversation_idx on public.messages (conversation_id, created_at desc, id desc);

create table public.message_receipts (
  message_id uuid not null references public.messages (id) on delete cascade,
  user_id uuid not null references public.users (id) on delete cascade,
  read_at timestamptz not null default now(),
  primary key (message_id, user_id)
);

-- -----------------------------------------------------------------------------
-- Moments (social feed)
-- -----------------------------------------------------------------------------
create table public.moments (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.users (id) on delete cascade,
  kind text not null check (kind in ('TEXT', 'IMAGE', 'VIDEO', 'VOICE', 'POLL', 'QUESTION', 'ACTIVITY')),
  body text check (char_length(body) <= 1000),
  media_path text,
  poll_options jsonb,
  activity_id uuid references public.activities (id) on delete set null,
  visibility text not null default 'PUBLIC' check (visibility in ('PUBLIC', 'CONNECTIONS', 'PRIVATE')),
  is_story boolean not null default false,
  expires_at timestamptz,
  moderation_status text not null default 'VISIBLE' check (moderation_status in ('VISIBLE', 'HIDDEN', 'REMOVED')),
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index moments_feed_idx on public.moments (created_at desc) where deleted_at is null and moderation_status = 'VISIBLE';
create index moments_author_idx on public.moments (author_id, created_at desc);

create table public.moment_reactions (
  moment_id uuid not null references public.moments (id) on delete cascade,
  user_id uuid not null references public.users (id) on delete cascade,
  reaction text not null check (reaction in ('LOVE', 'FIRE', 'LAUGH', 'WOW', 'HUG')),
  created_at timestamptz not null default now(),
  primary key (moment_id, user_id)
);

create table public.moment_comments (
  id uuid primary key default gen_random_uuid(),
  moment_id uuid not null references public.moments (id) on delete cascade,
  author_id uuid not null references public.users (id) on delete cascade,
  parent_id uuid references public.moment_comments (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 500),
  moderation_status text not null default 'VISIBLE' check (moderation_status in ('VISIBLE', 'HIDDEN', 'REMOVED')),
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index moment_comments_moment_idx on public.moment_comments (moment_id, created_at);

create table public.moment_poll_votes (
  moment_id uuid not null references public.moments (id) on delete cascade,
  user_id uuid not null references public.users (id) on delete cascade,
  option_index smallint not null check (option_index between 0 and 5),
  created_at timestamptz not null default now(),
  primary key (moment_id, user_id)
);

-- -----------------------------------------------------------------------------
-- Chemistry Mode
-- -----------------------------------------------------------------------------
create table public.chemistry_queue (
  user_id uuid primary key references public.users (id) on delete cascade,
  joined_at timestamptz not null default now()
);

create table public.chemistry_sessions (
  id uuid primary key default gen_random_uuid(),
  user_a uuid not null references public.users (id) on delete cascade,
  user_b uuid not null references public.users (id) on delete cascade,
  stage text not null default 'BLIND_INTRO'
    check (stage in ('BLIND_INTRO', 'QUESTIONS', 'THIS_OR_THAT', 'VOICE', 'REVEAL', 'CONNECTED', 'ENDED')),
  advance_a boolean not null default false,
  advance_b boolean not null default false,
  reveal_a boolean not null default false,
  reveal_b boolean not null default false,
  accept_a boolean not null default false,
  accept_b boolean not null default false,
  match_id uuid references public.matches (id) on delete set null,
  ended_by uuid references public.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (user_a <> user_b)
);
create index chemistry_sessions_a_idx on public.chemistry_sessions (user_a);
create index chemistry_sessions_b_idx on public.chemistry_sessions (user_b);
create trigger chemistry_sessions_updated_at before update on public.chemistry_sessions
  for each row execute function public.set_updated_at();

create table public.chemistry_answers (
  session_id uuid not null references public.chemistry_sessions (id) on delete cascade,
  user_id uuid not null references public.users (id) on delete cascade,
  stage text not null,
  question_key text not null,
  answer text not null check (char_length(answer) between 1 and 500),
  created_at timestamptz not null default now(),
  primary key (session_id, user_id, question_key)
);

-- -----------------------------------------------------------------------------
-- Virtual gifts (free economy first; premium requires verified payments)
-- -----------------------------------------------------------------------------
create table public.gifts (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  description text not null,
  category text not null check (category in ('FREE', 'PREMIUM', 'FRIENDSHIP', 'ACTIVITY')),
  is_premium boolean not null default false,
  price_kobo integer check (price_kobo is null or price_kobo > 0),
  romantic boolean not null default false,
  icon text not null,
  tone text not null default 'coral',
  animation text not null default 'float',
  weekly_allowance smallint not null default 0 check (weekly_allowance >= 0),
  active boolean not null default true,
  position smallint not null default 0,
  check ((is_premium and price_kobo is not null) or (not is_premium and price_kobo is null))
);

create table public.gift_inventory (
  user_id uuid not null references public.users (id) on delete cascade,
  gift_id uuid not null references public.gifts (id) on delete cascade,
  quantity integer not null default 0 check (quantity >= 0),
  updated_at timestamptz not null default now(),
  primary key (user_id, gift_id)
);

create table public.gift_allowance_claims (
  user_id uuid not null references public.users (id) on delete cascade,
  period text not null,
  granted integer not null,
  claimed_at timestamptz not null default now(),
  primary key (user_id, period)
);

create table public.gift_transactions (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.users (id) on delete cascade,
  recipient_id uuid not null references public.users (id) on delete cascade,
  gift_id uuid not null references public.gifts (id),
  message text check (char_length(message) <= 200),
  idempotency_key text not null check (char_length(idempotency_key) between 8 and 64),
  status text not null default 'DELIVERED' check (status in ('DELIVERED', 'HIDDEN_BY_RECIPIENT')),
  show_on_profile boolean not null default false,
  created_at timestamptz not null default now(),
  unique (sender_id, idempotency_key),
  check (sender_id <> recipient_id)
);
create index gift_transactions_recipient_idx on public.gift_transactions (recipient_id, created_at desc);
create index gift_transactions_sender_idx on public.gift_transactions (sender_id, created_at desc);

alter table public.messages
  add constraint messages_gift_fk foreign key (gift_transaction_id)
  references public.gift_transactions (id) on delete set null;

-- -----------------------------------------------------------------------------
-- Connection journey, streaks, challenges
-- -----------------------------------------------------------------------------
create table public.connection_progress (
  match_id uuid primary key references public.matches (id) on delete cascade,
  stage smallint not null default 1 check (stage between 1 and 6),
  paused boolean not null default false,
  hidden_by_a boolean not null default false,
  hidden_by_b boolean not null default false,
  relationship_status text not null default 'NONE'
    check (relationship_status in ('NONE', 'TALKING', 'DATING', 'EXCLUSIVE', 'IN_A_RELATIONSHIP', 'CLOSE_FRIENDS', 'BESTIES')),
  proposed_status text
    check (proposed_status in ('NONE', 'TALKING', 'DATING', 'EXCLUSIVE', 'IN_A_RELATIONSHIP', 'CLOSE_FRIENDS', 'BESTIES')),
  proposed_by uuid references public.users (id) on delete set null,
  proposed_at timestamptz,
  anniversary_on date,
  reminders_enabled boolean not null default false,
  updated_at timestamptz not null default now()
);
create trigger connection_progress_updated_at before update on public.connection_progress
  for each row execute function public.set_updated_at();

create table public.connection_milestones (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.matches (id) on delete cascade,
  key text not null,
  -- SYSTEM milestones record objective events (first message, challenge done).
  -- MUTUAL milestones require both people to confirm.
  kind text not null default 'SYSTEM' check (kind in ('SYSTEM', 'MUTUAL')),
  confirmed_by_a boolean not null default false,
  confirmed_by_b boolean not null default false,
  achieved_at timestamptz,
  note text check (char_length(note) <= 200),
  created_at timestamptz not null default now(),
  unique (match_id, key)
);

create table public.streaks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  kind text not null check (kind in ('VIBE_CHECK', 'FRIENDSHIP', 'CHEMISTRY', 'ACTIVITY', 'WEEKLY_CHALLENGE')),
  match_id uuid references public.matches (id) on delete cascade,
  current_count integer not null default 0 check (current_count >= 0),
  longest_count integer not null default 0 check (longest_count >= 0),
  last_activity_on date,
  updated_at timestamptz not null default now()
);
create unique index streaks_unique_idx on public.streaks
  (user_id, kind, coalesce(match_id, '00000000-0000-0000-0000-000000000000'::uuid));

create table public.challenges (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  description text not null,
  audience text not null check (audience in ('DATING', 'FRIENDSHIP', 'ANY', 'GROUP')),
  questions jsonb not null,
  icon text not null default 'sparkles',
  active boolean not null default true
);

create table public.challenge_runs (
  id uuid primary key default gen_random_uuid(),
  challenge_id uuid not null references public.challenges (id) on delete cascade,
  match_id uuid references public.matches (id) on delete cascade,
  activity_id uuid references public.activities (id) on delete cascade,
  started_by uuid not null references public.users (id) on delete cascade,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  check ((match_id is not null) <> (activity_id is not null))
);
create index challenge_runs_match_idx on public.challenge_runs (match_id);

create table public.challenge_participants (
  run_id uuid not null references public.challenge_runs (id) on delete cascade,
  user_id uuid not null references public.users (id) on delete cascade,
  answers jsonb not null default '[]'::jsonb,
  completed_at timestamptz,
  primary key (run_id, user_id)
);

-- -----------------------------------------------------------------------------
-- Notifications, compliments
-- -----------------------------------------------------------------------------
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  kind text not null,
  title text not null,
  body text,
  link text,
  data jsonb not null default '{}'::jsonb,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);
create index notifications_unread_idx on public.notifications (user_id) where read_at is null;

-- Anonymous to the recipient; the sender remains visible to moderators.
create table public.compliments (
  id uuid primary key default gen_random_uuid(),
  from_user uuid not null references public.users (id) on delete cascade,
  to_user uuid not null references public.users (id) on delete cascade,
  body text not null check (char_length(body) between 3 and 200),
  status text not null default 'DELIVERED' check (status in ('DELIVERED', 'HIDDEN', 'REPORTED')),
  created_at timestamptz not null default now(),
  check (from_user <> to_user)
);
create index compliments_to_idx on public.compliments (to_user, created_at desc);
create index compliments_from_idx on public.compliments (from_user, created_at desc);

-- -----------------------------------------------------------------------------
-- Safety, moderation, verification
-- -----------------------------------------------------------------------------
create table public.blocks (
  blocker_id uuid not null references public.users (id) on delete cascade,
  blocked_id uuid not null references public.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
create index blocks_blocked_idx on public.blocks (blocked_id);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid references public.users (id) on delete set null,
  target_user_id uuid references public.users (id) on delete set null,
  target_kind text not null check (target_kind in ('USER', 'MESSAGE', 'ACTIVITY', 'MOMENT', 'COMMENT', 'COMPLIMENT')),
  target_id uuid not null,
  reason text not null check (reason in ('SPAM', 'SCAM', 'HARASSMENT', 'HATE', 'NUDITY', 'UNDERAGE', 'IMPERSONATION', 'VIOLENCE', 'SELF_HARM', 'OFFLINE_SAFETY', 'OTHER')),
  details text check (char_length(details) <= 1000),
  status text not null default 'OPEN' check (status in ('OPEN', 'IN_REVIEW', 'ACTIONED', 'DISMISSED')),
  assigned_to uuid references public.users (id) on delete set null,
  resolution_note text,
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index reports_queue_idx on public.reports (status, created_at);
create index reports_target_user_idx on public.reports (target_user_id);
create unique index reports_one_open_per_reporter on public.reports (reporter_id, target_kind, target_id)
  where status in ('OPEN', 'IN_REVIEW');
create trigger reports_updated_at before update on public.reports
  for each row execute function public.set_updated_at();

create table public.moderation_actions (
  id uuid primary key default gen_random_uuid(),
  moderator_id uuid references public.users (id) on delete set null,
  target_user_id uuid references public.users (id) on delete set null,
  report_id uuid references public.reports (id) on delete set null,
  action text not null check (action in ('WARN', 'SUSPEND', 'BAN', 'RESTORE', 'REMOVE_CONTENT', 'DISMISS_REPORT', 'APPROVE_VERIFICATION', 'REJECT_VERIFICATION')),
  reason text not null check (char_length(reason) between 3 and 1000),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index moderation_actions_target_idx on public.moderation_actions (target_user_id, created_at desc);

create table public.verification_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  kind text not null check (kind in ('EMAIL', 'PHONE', 'PHOTO', 'PASSWORD_RESET')),
  status text not null default 'PENDING' check (status in ('PENDING', 'APPROVED', 'REJECTED', 'EXPIRED')),
  target text,
  secret_hash text,
  attempts smallint not null default 0,
  evidence_path text,
  pose_hint text,
  expires_at timestamptz,
  reviewed_by uuid references public.users (id) on delete set null,
  reviewed_at timestamptz,
  review_note text,
  created_at timestamptz not null default now()
);
create index verification_records_user_idx on public.verification_records (user_id, kind, created_at desc);
create index verification_records_queue_idx on public.verification_records (kind, status) where status = 'PENDING';

create table public.safety_checkins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  label text not null check (char_length(label) between 2 and 120),
  match_id uuid references public.matches (id) on delete set null,
  activity_id uuid references public.activities (id) on delete set null,
  trusted_contact_name text check (char_length(trusted_contact_name) <= 80),
  trusted_contact_email text check (char_length(trusted_contact_email) <= 254),
  check_in_at timestamptz not null,
  status text not null default 'SCHEDULED' check (status in ('SCHEDULED', 'SAFE', 'MISSED', 'CANCELLED')),
  confirmed_at timestamptz,
  created_at timestamptz not null default now()
);
create index safety_checkins_due_idx on public.safety_checkins (status, check_in_at);

-- -----------------------------------------------------------------------------
-- Subscriptions & payments (Paystack-ready, verified webhooks only)
-- -----------------------------------------------------------------------------
create table public.subscription_plans (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code in ('FREE', 'PLUS', 'PREMIUM')),
  name text not null,
  description text not null,
  price_kobo integer not null check (price_kobo >= 0),
  currency text not null default 'NGN',
  interval text not null check (interval in ('NONE', 'MONTHLY', 'YEARLY')),
  features jsonb not null default '[]'::jsonb,
  provider_plan_code text,
  active boolean not null default true,
  position smallint not null default 0
);

create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  plan_id uuid not null references public.subscription_plans (id),
  status text not null check (status in ('ACTIVE', 'CANCELLED', 'EXPIRED', 'PAST_DUE')),
  provider text not null default 'PAYSTACK',
  provider_subscription_code text,
  current_period_end timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index subscriptions_one_active on public.subscriptions (user_id) where status = 'ACTIVE';
create trigger subscriptions_updated_at before update on public.subscriptions
  for each row execute function public.set_updated_at();

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  plan_id uuid references public.subscription_plans (id),
  provider text not null default 'PAYSTACK',
  reference text not null unique,
  amount_kobo integer not null check (amount_kobo > 0),
  currency text not null default 'NGN',
  status text not null default 'PENDING' check (status in ('PENDING', 'SUCCEEDED', 'FAILED', 'REFUNDED')),
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index payments_user_idx on public.payments (user_id, created_at desc);
create trigger payments_updated_at before update on public.payments
  for each row execute function public.set_updated_at();

-- Idempotency ledger for provider webhooks: a duplicate delivery is a no-op.
create table public.payment_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null,
  event_key text not null,
  event_type text not null,
  payload jsonb not null,
  processed_at timestamptz not null default now(),
  unique (provider, event_key)
);

-- -----------------------------------------------------------------------------
-- Audit log (service role only)
-- -----------------------------------------------------------------------------
create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.users (id) on delete set null,
  action text not null,
  target_type text,
  target_id text,
  metadata jsonb not null default '{}'::jsonb,
  ip_hash text,
  created_at timestamptz not null default now()
);
create index audit_logs_created_idx on public.audit_logs (created_at desc);
create index audit_logs_actor_idx on public.audit_logs (actor_id, created_at desc);
