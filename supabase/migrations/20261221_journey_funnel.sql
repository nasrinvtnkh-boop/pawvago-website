-- Aggregate counts in local reporting days. A step is counted at most once per page load.
-- Confirmed accounts and first saved trips come from existing authoritative records.
create schema pv_journey_private;
revoke all on schema pv_journey_private from public, anon, authenticated;
grant usage on schema pv_journey_private to anon;

create table pv_journey_private.daily (
  day date not null,
  step text not null check (step in ('places_to_planner','planner_start','results_shown','signup_open','signup_requested')),
  hits bigint not null default 0,
  primary key (day, step)
);
alter table pv_journey_private.daily enable row level security;
revoke all on table pv_journey_private.daily from public, anon, authenticated;

-- Only the server knows the existing quota secret. No access to its schema is granted.
create function pv_journey_private.count_step(p_secret text, p_step text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if p_secret is null or length(p_secret) <> 72 or
    not exists (select 1 from pv_quota_private.server_key where id and digest = sha256(convert_to(p_secret, 'UTF8'))) then
    return false;
  end if;
  insert into pv_journey_private.daily as d (day, step, hits)
  values ((now() at time zone 'Europe/Paris')::date, p_step, 1)
  on conflict (day, step) do update set hits = d.hits + 1;
  return true;
end;
$$;
revoke all on function pv_journey_private.count_step(text, text) from public, anon, authenticated;
grant execute on function pv_journey_private.count_step(text, text) to anon;

create function public.record_journey_step(p_secret text, p_step text)
returns boolean language sql security invoker set search_path = ''
as $$ select pv_journey_private.count_step(p_secret, p_step) $$;
revoke all on function public.record_journey_step(text, text) from public, anon, authenticated;
grant execute on function public.record_journey_step(text, text) to anon;

-- Admin-only totals. Different steps can occur on different days, including after email verification.
create view pv_journey_private.funnel_daily with (security_invoker = true) as
select day, step, hits from pv_journey_private.daily
union all
select (email_confirmed_at at time zone 'Europe/Paris')::date, 'email_confirmed', count(*)
from auth.users where email_confirmed_at is not null and deleted_at is null group by 1
union all
select (first_trip at time zone 'Europe/Paris')::date, 'first_trip_saved', count(*)
from (select min(created_at) as first_trip from public.trips where user_id is not null group by user_id) t
where first_trip is not null group by 1;
revoke all on table pv_journey_private.funnel_daily from public, anon, authenticated;
