-- Engagement features: Owambe Hour bonus, daily jobs, friend vouches, slow photo reveal,
-- voice hello, mood of the day, SoftCash shop frames, bill roulette and Two Truths and a Lie.
-- Server only: RLS is on and there are no policies; the API reads and writes these.

alter table public.softcash_wallets add column owambe_claimed_period text;

-- Remembers which daily job already ran today, so a reminder goes out once.
create table public.daily_job_runs (
  job text not null,
  day date not null,
  ran_at timestamptz not null default now(),
  primary key (job, day)
);
alter table public.daily_job_runs enable row level security;
grant all on public.daily_job_runs to service_role;

-- A friend vouches for someone.
create table public.vouches (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.users (id) on delete cascade,
  subject_id uuid not null references public.users (id) on delete cascade,
  body text not null check (char_length(body) between 3 and 140),
  created_at timestamptz not null default now(),
  unique (author_id, subject_id),
  check (author_id <> subject_id)
);
create index vouches_subject_idx on public.vouches (subject_id, created_at desc);
alter table public.vouches enable row level security;
grant all on public.vouches to service_role;

-- Photos start blurred and clear up as two people talk.
alter table public.matches add column slow_reveal boolean not null default false;

-- Mood of the day and the SoftCash shop's profile frame. (The voice hello uses the existing voice_intro_path.)
alter table public.profiles add column mood text check (char_length(mood) <= 24);
alter table public.profiles add column mood_set_at timestamptz;
alter table public.profiles add column frame text check (char_length(frame) <= 24);

-- Bill roulette: two people let chance decide who pays, in SoftCash.
create table public.date_bets (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.matches (id) on delete cascade,
  proposer_id uuid not null references public.users (id) on delete cascade,
  other_id uuid not null references public.users (id) on delete cascade,
  amount bigint not null check (amount >= 1000),
  status text not null default 'PENDING' check (status in ('PENDING', 'ACCEPTED', 'DECLINED')),
  loser_id uuid references public.users (id) on delete set null,
  created_at timestamptz not null default now(),
  answered_at timestamptz
);
create unique index date_bets_one_pending_idx on public.date_bets (match_id) where status = 'PENDING';
alter table public.date_bets enable row level security;
grant all on public.date_bets to service_role;

-- Two Truths and a Lie in a chat.
create table public.two_truths (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  author_id uuid not null references public.users (id) on delete cascade,
  statements text[] not null check (array_length(statements, 1) = 3),
  lie_index smallint not null check (lie_index between 0 and 2),
  guess smallint check (guess between 0 and 2),
  guessed_right boolean,
  created_at timestamptz not null default now(),
  answered_at timestamptz
);
create unique index two_truths_one_open_idx on public.two_truths (conversation_id) where answered_at is null;
alter table public.two_truths enable row level security;
grant all on public.two_truths to service_role;

-- What members have bought in the SoftCash shop.
create table public.softcash_purchases (
  user_id uuid not null references public.users (id) on delete cascade,
  item_key text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, item_key)
);
alter table public.softcash_purchases enable row level security;
grant all on public.softcash_purchases to service_role;
