-- Independent of outbound campaigns. No trigger sends mail.
create schema pv_checklist_private;
revoke all on schema pv_checklist_private from public, anon, authenticated;
create table pv_checklist_private.preferences (
  address_hash bytea primary key,
  email text unique,
  lang text,
  requested_at timestamptz not null,
  confirmed_at timestamptz,
  withdrawn_at timestamptz,
  consent_version text not null default 'tips-offers-v1',
  check ((email is null) = (confirmed_at is null))
);
alter table pv_checklist_private.preferences enable row level security;
revoke all on pv_checklist_private.preferences from public, anon, authenticated;
create function pv_checklist_private.manage(p_secret text,p_action text,p_email text,p_lang text,p_issued timestamptz)
returns boolean language plpgsql security definer set search_path = pg_catalog as $$
declare k bytea;
begin
  if p_secret is null or length(p_secret) <> 72 or not exists
    (select 1 from pv_quota_private.server_key where id and digest = sha256(convert_to(p_secret,'UTF8')))
  then return false; end if;
  if p_email is null or p_issued is null or p_issued > now()+interval '1 minute' then return false; end if;
  k := sha256(convert_to(p_secret || ':email:' || p_email,'UTF8'));
  if p_action='stop' then
    insert into pv_checklist_private.preferences(address_hash,requested_at,withdrawn_at)
    values(k,p_issued,now())
    on conflict(address_hash) do update set email=null,lang=null,confirmed_at=null,withdrawn_at=now();
    return true;
  end if;
  if p_action='confirm' and p_lang in ('en','fr','fa') and p_issued >= now()-interval '48 hours'
    and not exists (select 1 from public.outreach_suppressions where lower(trim(email))=p_email)
  then
    insert into pv_checklist_private.preferences as pref(address_hash,email,lang,requested_at,confirmed_at)
    values(k,p_email,p_lang,p_issued,now())
    on conflict(address_hash) do update set email=excluded.email,lang=excluded.lang,
      requested_at=excluded.requested_at,confirmed_at=now(),withdrawn_at=null
    where pref.withdrawn_at < excluded.requested_at;
    return found or exists(select 1 from pv_checklist_private.preferences where address_hash=k and email=p_email);
  end if;
  return false;
end $$;
create function public.checklist_consent(p_secret text,p_action text,p_email text,p_lang text,p_issued timestamptz)
returns boolean language sql security invoker set search_path = pg_catalog as $$
  select pv_checklist_private.manage(p_secret,p_action,p_email,p_lang,p_issued)
$$;
revoke all on function pv_checklist_private.manage(text,text,text,text,timestamptz) from public,anon,authenticated;
revoke all on function public.checklist_consent(text,text,text,text,timestamptz) from public,anon,authenticated;
grant usage on schema pv_checklist_private to anon;
grant execute on function pv_checklist_private.manage(text,text,text,text,timestamptz) to anon;
grant execute on function public.checklist_consent(text,text,text,text,timestamptz) to anon;
