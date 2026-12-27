-- Reconstructed historical reference. Verify original constraints before replay.
begin;
create table public.business_customers (
  business_customer_id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(business_id),
  customer_id uuid not null references public.users(user_id),
  created_at timestamptz not null default now(),
  unique (business_id,customer_id)
);
alter table public.business_customers enable row level security;
revoke all on public.business_customers from public,anon,authenticated;
grant select,insert,update,delete on public.business_customers to service_role;
commit;
