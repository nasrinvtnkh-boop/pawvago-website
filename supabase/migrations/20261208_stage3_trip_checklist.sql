-- Stage 3: one saved checklist per trip, shared by the website and the mobile app.
-- trip_tasks had 0 rows when this ran; nothing existing is changed or removed.

alter table public.trip_tasks add column if not exists item_key text;
alter table public.trip_tasks add column if not exists mandatory boolean not null default false;
comment on column public.trip_tasks.item_key is
  'Stable checklist key: doc:<rule>, eq:<item>, mode:<mode>:<item> or custom:<uuid>. One row per trip and key.';

-- One row per trip and checklist item (NULL keys stay allowed for free-form tasks).
alter table public.trip_tasks drop constraint if exists trip_tasks_trip_item_key;
alter table public.trip_tasks add constraint trip_tasks_trip_item_key unique (trip_id, item_key);

alter table public.trip_tasks drop constraint if exists trip_tasks_status_check;
alter table public.trip_tasks add constraint trip_tasks_status_check
  check (status is null or status in ('todo', 'done'));
alter table public.trip_tasks drop constraint if exists trip_tasks_type_check;
alter table public.trip_tasks add constraint trip_tasks_type_check
  check (task_type is null or task_type in ('document', 'equipment', 'transport', 'custom'));

create index if not exists idx_trip_tasks_user on public.trip_tasks (user_id);

-- Security: a task may only point at a trip owned by the same user (before, any trip id passed).
drop policy if exists "Users can create own tasks" on public.trip_tasks;
create policy "Users can create own tasks" on public.trip_tasks for insert
  with check (auth.uid() = user_id and exists (
    select 1 from public.trips t where t.id = trip_id and t.user_id = auth.uid()));
drop policy if exists "Users can update own tasks" on public.trip_tasks;
create policy "Users can update own tasks" on public.trip_tasks for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id and exists (
    select 1 from public.trips t where t.id = trip_id and t.user_id = auth.uid()));
