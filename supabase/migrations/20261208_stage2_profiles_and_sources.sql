-- Stage 2 of the unified travel engine. Applied to project zlwxnycvdihxnfsoobjl on 2026-12-08.
-- Additive only: no existing row or column is changed or removed.

-- 1. One user profile per account. Accounts existed with no profile row, because no code
--    or trigger ever created one. New accounts now get one automatically.
create or replace function pawvago_private.ensure_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id) values (new.id) on conflict (id) do nothing;
  return new;
end;
$$;
revoke all on function pawvago_private.ensure_profile() from public, anon, authenticated;

drop trigger if exists pawvago_ensure_profile on auth.users;
create trigger pawvago_ensure_profile
  after insert on auth.users
  for each row execute function pawvago_private.ensure_profile();

-- Existing accounts (insert only; existing profile rows are left untouched).
insert into public.profiles (id)
select u.id from auth.users u
on conflict (id) do nothing;

-- 2. Document where transport rules live, so nobody edits a stale copy.
--    These legacy tables are kept (no data deleted) but are not read by the site.
comment on table public.airlines is
  'LEGACY, not read by the site. Airline pet rules live in data/pet-policy-snapshot.json (reviewed, source-linked, monitored daily) and are served through travel-engine.js.';
comment on table public.airline_rules is
  'LEGACY, not read by the site. See data/pet-policy-snapshot.json and travel-engine.js.';
comment on table public.country_rules is
  'LEGACY, not read by the site. Country entry rules live in data/pet-policy-snapshot.json (countries[].pet_entry with official sources).';
comment on table public.rule_sources is
  'LEGACY, empty. Policy sources are recorded per rule in data/*.json and checked by the policy monitor (POLICY-MAINTENANCE.md).';
