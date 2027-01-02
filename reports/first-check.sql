-- Aggregate only. Use Paris dates. The end date is exclusive.
-- Set start to the first full day of telemetry, never backfill from trips.
with bounds as (
 select (now() at time zone 'Europe/Paris')::date - 1 as start_day,
        (now() at time zone 'Europe/Paris')::date as end_day
), cohort as (
 select c.channel, c.completed_at
 from auth.users u cross join bounds b
 left join public.first_trip_checks c on c.user_id=u.id
   and c.completed_at>=u.created_at and c.completed_at<b.end_day::timestamp at time zone 'Europe/Paris'
 where u.created_at>=b.start_day::timestamp at time zone 'Europe/Paris'
   and u.created_at<b.end_day::timestamp at time zone 'Europe/Paris'
)
select count(*) as signups, count(completed_at) as first_checks,
 (select jsonb_object_agg(channel,n) from
   (select channel,count(*) n from cohort where completed_at is not null group by channel) s
 ) as first_checks_by_completion_channel
from cohort;
