-- Reconstructed baseline from PostgREST metadata. Confirm original checks/grants via pg_catalog.
begin;
create table public.businesses (
  business_id uuid primary key default gen_random_uuid(),
  business_name text not null, slug text not null unique, business_type text not null,
  email text, phone text, county text, address text, logo_url text,
  currency text not null default 'KES', timezone text not null default 'Africa/Nairobi',
  status text not null default 'pending',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
alter table public.businesses enable row level security;
revoke all on public.businesses from public,anon,authenticated;
grant select,insert,update on public.businesses to service_role;
commit;
