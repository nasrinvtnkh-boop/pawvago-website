-- Pre-sale interest list for the €15 Verified Trip File (/verified-trip-file).
-- Insert-only for the public: nobody but the service role can read the list.
create table if not exists public.trip_pack_interest (
  id bigint generated always as identity primary key,
  email text not null check (char_length(email) between 5 and 254 and email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  route text check (route is null or char_length(route) <= 120),
  lang text check (lang is null or char_length(lang) <= 8),
  created_at timestamptz not null default now()
);
alter table public.trip_pack_interest enable row level security;
revoke all on public.trip_pack_interest from anon, authenticated;
grant insert (email, route, lang) on public.trip_pack_interest to anon, authenticated;
create policy "anyone can register interest" on public.trip_pack_interest
  for insert to anon, authenticated with check (true);
