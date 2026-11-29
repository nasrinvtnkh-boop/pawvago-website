create table if not exists public.ai_request_quota (
 scope text not null,
 bucket date not null,
 request_count integer not null default 0 check(request_count >= 0),
 primary key(scope,bucket)
);
alter table public.ai_request_quota enable row level security;
revoke all on public.ai_request_quota from public, anon, authenticated;
grant select,insert,update,delete on public.ai_request_quota to service_role;
create or replace function public.consume_ai_quota(p_user uuid)
returns boolean language plpgsql security invoker set search_path=pg_catalog as $$
declare n integer; d date := (now() at time zone 'UTC')::date;
begin
 if p_user is null then return false; end if;
 insert into public.ai_request_quota(scope,bucket,request_count) values ('user:'||p_user::text,d,1)
 on conflict(scope,bucket) do update set request_count=public.ai_request_quota.request_count+1
 where public.ai_request_quota.request_count<30 returning request_count into n;
 if not found then return false; end if;
 insert into public.ai_request_quota(scope,bucket,request_count) values ('global',d,1)
 on conflict(scope,bucket) do update set request_count=public.ai_request_quota.request_count+1
 where public.ai_request_quota.request_count<300 returning request_count into n;
 return found;
end;$$;
revoke all on function public.consume_ai_quota(uuid) from public,anon,authenticated;
grant execute on function public.consume_ai_quota(uuid) to service_role;
