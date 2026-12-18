-- Incremental migration against the deployed tenant schema. Never infer legacy ownership.
begin;
do $$
declare t text;
begin
  foreach t in array array['businesses','business_members','business_customers','staff',
    'staff_services','staff_schedules','staff_breaks','services','appointments','salon_settings']
  loop
    if not exists(select from information_schema.columns where table_schema='public'
      and table_name=t and column_name='business_id' and data_type='uuid') then
      raise exception 'Missing %.business_id UUID. Restore tenant baseline first.', t;
    end if;
  end loop;
end $$;

create unique index if not exists bookify_slug_unique on public.businesses(lower(slug));
create unique index if not exists bookify_member_unique on public.business_members(business_id,user_id);
alter table public.businesses enable row level security;
alter table public.business_members enable row level security;
revoke all on public.businesses, public.business_members from public, anon, authenticated;
grant select, insert, update on public.businesses, public.business_members to service_role;

-- Registration remains disabled, including any function from an earlier draft.
drop function if exists public.register_business(uuid,jsonb);

create or replace function public.update_business_profile(p_user uuid,p_business uuid,p_fields jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare b public.businesses;
begin
  perform 1 from public.business_members where business_id=p_business and user_id=p_user
    and status='active' and role in ('owner','admin') for update;
  if not found then return null; end if;
  update public.businesses set
    business_name=coalesce(p_fields->>'business_name',business_name),
    slug=coalesce(p_fields->>'slug',slug),
    business_type=coalesce(p_fields->>'business_type',business_type),
    email=coalesce(p_fields->>'email',email),phone=coalesce(p_fields->>'phone',phone),
    county=coalesce(p_fields->>'county',county),address=coalesce(p_fields->>'address',address),
    updated_at=now()
  where business_id=p_business and status='active' returning * into b;
  if not found then return null; end if;
  return jsonb_build_object('business_id',b.business_id,'business_name',b.business_name,
    'slug',b.slug,'business_type',b.business_type,'email',b.email,'phone',b.phone,
    'county',b.county,'address',b.address,'status',b.status);
end $$;

revoke all on function public.update_business_profile(uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.update_business_profile(uuid,uuid,jsonb) to service_role;
commit;
