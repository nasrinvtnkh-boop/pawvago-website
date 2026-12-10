-- Smart Timeline: dated email reminders for a member's trip.
-- The dashboard computes the steps (smart-timeline.js) and saves them here when the member turns reminders on;
-- scripts/send-trip-reminders.mjs emails the ones that are due, once each.

alter table public.trips
  add column if not exists smart_reminders boolean not null default false,
  add column if not exists reminder_lang text not null default 'en' check (reminder_lang in ('en', 'fr', 'fa')),
  add column if not exists reminder_token uuid not null default gen_random_uuid();

create unique index if not exists trips_reminder_token_key on public.trips (reminder_token);

create table if not exists public.trip_reminders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  trip_id uuid not null references public.trips (id) on delete cascade,
  step_key text not null check (step_key ~ '^[a-z0-9:-]{1,40}$'),
  remind_on date not null,
  deadline date not null,
  title jsonb not null check (length(title::text) <= 600),
  detail jsonb not null check (length(detail::text) <= 2000),
  sent_at timestamptz,
  last_error text,
  created_at timestamptz not null default now(),
  unique (trip_id, step_key)
);

create index if not exists trip_reminders_due_idx on public.trip_reminders (remind_on) where sent_at is null;
create index if not exists trip_reminders_user_idx on public.trip_reminders (user_id);

alter table public.trip_reminders enable row level security;

-- Members manage only the reminders of their own trips. Sending (sent_at) is done with the service role.
create policy "Users can view own reminders" on public.trip_reminders
  for select using ((select auth.uid()) = user_id);
create policy "Users can create own reminders" on public.trip_reminders
  for insert with check ((select auth.uid()) = user_id and sent_at is null
    and exists (select 1 from public.trips t where t.id = trip_id and t.user_id = (select auth.uid())));
create policy "Users can delete own reminders" on public.trip_reminders
  for delete using ((select auth.uid()) = user_id);

-- One-click stop link in every reminder email (no sign-in needed): turns reminders off for that trip.
create or replace function public.trip_reminders_stop(p_token uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_trip uuid;
begin
  update public.trips set smart_reminders = false where reminder_token = p_token returning id into v_trip;
  if v_trip is null then return false; end if;
  delete from public.trip_reminders where trip_id = v_trip and sent_at is null;
  return true;
end;
$$;

revoke all on function public.trip_reminders_stop(uuid) from public;
grant execute on function public.trip_reminders_stop(uuid) to anon, authenticated;
