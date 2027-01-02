-- First successful signed-in planner submission per account. No backfill.
create table public.first_trip_checks (
  user_id uuid primary key references auth.users(id) on delete cascade,
  completed_at timestamptz not null default now(),
  channel text not null check (channel in ('instagram','facebook','youtube','reddit','google','partner','unknown'))
);
alter table public.first_trip_checks enable row level security;
revoke all on public.first_trip_checks from public, anon, authenticated;

create function public.record_first_trip_check(p_channel text)
returns void language sql security definer set search_path = '' as $$
  insert into public.first_trip_checks (user_id,channel)
  select auth.uid(), p_channel where auth.uid() is not null
  on conflict (user_id) do nothing;
$$;
revoke all on function public.record_first_trip_check(text) from public, anon;
grant execute on function public.record_first_trip_check(text) to authenticated;
