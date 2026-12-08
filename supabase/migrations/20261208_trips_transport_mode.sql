-- Stage 1 of the unified travel engine. Applied to project zlwxnycvdihxnfsoobjl on 2026-12-08.
-- Additive only: no existing row or column is changed or removed.

-- 1. Backup taken before the change (private schema, not exposed through the API).
create schema if not exists pv_backup;
revoke all on schema pv_backup from anon, authenticated;
create table if not exists pv_backup.trips_20261208 as select * from public.trips;
alter table pv_backup.trips_20261208 enable row level security;
revoke all on pv_backup.trips_20261208 from anon, authenticated;

-- 2. One transport mode per trip, shared by every planner. NULL = not chosen yet.
alter table public.trips add column if not exists transport_mode text;
alter table public.trips drop constraint if exists trips_transport_mode_check;
alter table public.trips add constraint trips_transport_mode_check
  check (transport_mode is null or transport_mode in ('air','rail','road','bus','ferry'));
comment on column public.trips.transport_mode is 'Shared travel engine mode. NULL = not chosen yet.';

-- Rollback (if ever needed): alter table public.trips drop column transport_mode;
