-- The project does not grant new tables to API roles by default.
-- Members read, add and remove their own reminders (RLS decides which rows); the daily sender reads them and marks them sent.
grant select, insert, delete on public.trip_reminders to authenticated;
grant select, update on public.trip_reminders to service_role;
