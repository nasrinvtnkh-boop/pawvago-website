-- Apply only after review, preferably to an isolated test database.
begin;
create table if not exists public.billing_test_customers (
 user_id uuid primary key references auth.users(id) on delete cascade,
 stripe_customer_id text not null unique check (stripe_customer_id ~ '^cus_')
);
alter table public.billing_test_customers enable row level security;
revoke all on public.billing_test_customers from public, anon, authenticated;
grant select,insert,update,delete on public.billing_test_customers to service_role;
commit;
