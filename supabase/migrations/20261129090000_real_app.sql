-- =============================================================================
-- Real accounts: Google sign-in, member-created communities, a shorter Love DNA
-- quiz and emoji gifts.
-- =============================================================================

-- Sessions signed before this moment are refused (set after a password reset, or
-- when Google proves who owns an email address that was never confirmed).
alter table public.users add column sessions_valid_after timestamptz;

-- Accounts linked to an outside sign-in provider. Server only: RLS is on and no
-- policy exists, so members cannot read or write it.
create table public.oauth_identities (
  provider text not null check (provider in ('GOOGLE')),
  subject text not null,
  user_id uuid not null references public.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (provider, subject),
  unique (provider, user_id)
);
alter table public.oauth_identities enable row level security;
grant all on public.oauth_identities to service_role;

-- -----------------------------------------------------------------------------
-- Communities are created by members, and each has a group chat.
-- -----------------------------------------------------------------------------
delete from public.communities;

alter table public.communities
  add column created_by uuid references public.users (id) on delete set null,
  add column conversation_id uuid references public.conversations (id) on delete set null;
alter table public.communities
  add constraint communities_name_length check (char_length(name) between 3 and 60),
  add constraint communities_description_length check (char_length(description) between 10 and 500);

alter table public.conversations drop constraint conversations_kind_check;
alter table public.conversations add constraint conversations_kind_check
  check (kind in ('MATCH', 'ACTIVITY', 'DOUBLE_DATE', 'CHEMISTRY', 'COMMUNITY'));

alter table public.reports drop constraint reports_target_kind_check;
alter table public.reports add constraint reports_target_kind_check
  check (target_kind in ('USER', 'MESSAGE', 'ACTIVITY', 'MOMENT', 'COMMENT', 'COMPLIMENT', 'COMMUNITY'));

-- -----------------------------------------------------------------------------
-- Love DNA: ten questions.
-- -----------------------------------------------------------------------------
update public.love_dna_questions set active = false where key in ('first_date', 'cared_for', 'space', 'plans');

-- -----------------------------------------------------------------------------
-- Gifts are shown as emoji.
-- -----------------------------------------------------------------------------
update public.gifts g set icon = e.emoji
from (values
  ('rose', '🌹'), ('heart', '❤️'), ('coffee', '☕'), ('chocolate', '🍫'), ('flowers', '🌷'),
  ('sticker', '🥰'), ('hug', '🤗'), ('star', '⭐'), ('smiley', '😊'),
  ('bestie-badge', '🏅'), ('friendship-bracelet', '📿'), ('pizza', '🍕'), ('gaming-token', '🎮'), ('celebration', '🎉'),
  ('coffee-invite', '🫖'), ('movie-night', '🍿'), ('concert-surprise', '🎤'), ('activity-voucher', '🎫'),
  ('luxury-bouquet', '💐'), ('romantic-box', '🎁'), ('birthday-surprise', '🎂'), ('fireworks', '🎆'),
  ('personal-card', '💌'), ('harmattan-glow', '🏮')
) as e (slug, emoji)
where g.slug = e.slug;

update public.subscription_plans set features = replace(features::text, 'Activities and Moments', 'Activities and communities')::jsonb
where code = 'FREE';
