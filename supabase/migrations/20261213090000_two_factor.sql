-- Two-factor sign-in (authenticator app codes). Server only: RLS is on and no policy exists,
-- so members cannot read or write the table directly. The secret is stored encrypted.
create table public.user_two_factor (
  user_id uuid primary key references public.users (id) on delete cascade,
  secret_encrypted text not null,
  -- Null while the member is still setting it up; set once they enter a first correct code.
  enabled_at timestamptz,
  -- The latest 30-second step already used, so one code can't be used twice.
  last_step bigint,
  -- Hashes of one-time recovery codes, for when the phone is lost.
  recovery_hashes text[] not null default '{}',
  created_at timestamptz not null default now()
);
alter table public.user_two_factor enable row level security;
grant all on public.user_two_factor to service_role;
