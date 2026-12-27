begin;
alter table public.businesses add column if not exists setup_key uuid,
  add column if not exists setup_preferences jsonb;
alter table public.salon_settings add column if not exists weekly_hours jsonb;
alter table public.staff add column if not exists setup_key uuid;
alter table public.services add column if not exists setup_key uuid;
create unique index if not exists business_setup_key on public.businesses(setup_key);
create unique index if not exists service_setup_key on public.services(business_id,setup_key);

-- Retain the registration transaction and serialize retries for the verified owner.
create or replace function public.resume_business(p_user uuid,p_name text,p_email text,p_key uuid)
returns uuid language plpgsql security invoker set search_path='' as $$
declare tenant uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_user::text,0));
  select b.business_id into tenant from public.businesses b join public.business_members m using(business_id)
    where b.setup_key=p_key and m.user_id=p_user and m.role='owner'
      and b.status='active' and m.status='active';
  if found then return tenant; end if;
  tenant := public.start_business(p_user,p_name,p_email);
  update public.businesses set setup_key=p_key where business_id=tenant;
  return tenant;
end $$;
revoke all on function public.resume_business(uuid,text,text,uuid) from public,anon,authenticated;
grant execute on function public.resume_business(uuid,text,text,uuid) to service_role;
commit;
