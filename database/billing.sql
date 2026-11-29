create table if not exists public.stripe_billing (
 user_id uuid not null references auth.users(id) on delete cascade,
 mode text not null check (mode in ('test','live')),
 customer_id text not null,
 subscription_id text,
 status text not null default 'none',
 period_end timestamptz,
 cancel_at_period_end boolean not null default false,
 updated_at timestamptz not null default now(),
 primary key (user_id,mode), unique (mode,customer_id)
);
alter table public.stripe_billing enable row level security;
revoke all on public.stripe_billing from public, anon, authenticated;
grant select,insert,update,delete on public.stripe_billing to service_role;
