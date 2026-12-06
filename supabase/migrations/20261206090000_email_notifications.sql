-- Members get their notifications by email too. They can turn it off in Settings.
alter table public.users add column email_notifications boolean not null default true;
-- Which notifications have been emailed (also used to cap the emails one person gets in a day).
alter table public.notifications add column emailed_at timestamptz;
create index notifications_emailed_idx on public.notifications (user_id, emailed_at) where emailed_at is not null;
