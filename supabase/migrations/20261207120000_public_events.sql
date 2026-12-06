-- Public events: real-world events from an event provider (or added by hand by staff), shown beside
-- member-created plans. Members can also start a "Go Together" plan linked to an event.
-- Server only: RLS is on and there are no policies. The API reads and writes these tables.

create table public.event_cities (
  slug text primary key check (slug = lower(slug)),
  name text not null,
  state text,
  country_code text not null default 'NG',
  active boolean not null default true,
  position integer not null default 100
);
alter table public.event_cities enable row level security;
grant all on public.event_cities to service_role;
insert into public.event_cities (slug, name, state, position) values
  ('lagos', 'Lagos', 'Lagos', 1),
  ('ibadan', 'Ibadan', 'Oyo', 2),
  ('abuja', 'Abuja', 'FCT', 3);

create table public.external_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null check (char_length(provider) between 2 and 40),
  provider_event_id text not null,
  title text not null check (char_length(title) between 3 and 140),
  description text check (char_length(description) <= 2000),
  category_id uuid references public.activity_categories (id) on delete set null,
  image_url text check (char_length(image_url) <= 600),
  starts_at timestamptz not null,
  ends_at timestamptz,
  city text not null,
  state text,
  country_code text not null default 'NG',
  venue_name text,
  area_label text,
  is_free boolean,
  price_kobo bigint check (price_kobo >= 0),
  currency text not null default 'NGN',
  event_url text check (char_length(event_url) <= 600),
  ticket_url text check (char_length(ticket_url) <= 600),
  organiser_name text,
  status text not null default 'SCHEDULED' check (status in ('SCHEDULED', 'CANCELLED')),
  hidden boolean not null default false,
  hidden_reason text,
  raw jsonb,
  synced_at timestamptz not null default now(),
  verified_at timestamptz,
  created_by uuid references public.users (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (provider, provider_event_id)
);
create index external_events_start_idx on public.external_events (starts_at) where not hidden;
create index external_events_city_idx on public.external_events (lower(city), starts_at) where not hidden;
alter table public.external_events enable row level security;
grant all on public.external_events to service_role;

-- A "Go Together" plan is an ordinary member plan that points at an event.
alter table public.activities add column external_event_id uuid references public.external_events (id) on delete set null;
create index activities_event_idx on public.activities (external_event_id) where external_event_id is not null;

-- One row per provider sync, so staff can see whether the feed is healthy.
create table public.event_sync_runs (
  id uuid primary key default gen_random_uuid(),
  provider text not null,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  ok boolean,
  fetched integer not null default 0,
  upserted integer not null default 0,
  error text
);
alter table public.event_sync_runs enable row level security;
grant all on public.event_sync_runs to service_role;

-- Members create plans with their own role, so the new column needs its own insert permission.
grant insert (external_event_id) on public.activities to authenticated;
