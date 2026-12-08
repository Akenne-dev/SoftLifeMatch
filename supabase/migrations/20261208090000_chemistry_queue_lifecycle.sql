-- Chemistry queue lifecycle: pausing and a heartbeat so abandoned entries stop matching.
alter table public.chemistry_queue
  add column if not exists paused boolean not null default false,
  add column if not exists heartbeat_at timestamptz not null default now();
