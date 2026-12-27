begin;
create function public.start_business(p_user uuid, p_name text, p_email text)
returns uuid language plpgsql security invoker set search_path='' as $$
declare
  tenant uuid := gen_random_uuid();
  prefix text := trim(both '-' from left(regexp_replace(lower(p_name),'[^a-z0-9]+','-','g'),40));
begin
  perform pg_advisory_xact_lock(hashtextextended(p_user::text, 0));
  if exists(select 1 from public.business_members m join public.businesses b using(business_id) where m.user_id=p_user and m.role='owner' and lower(b.business_name)=lower(p_name)) then
    raise unique_violation using message='Existing owner';
  end if;
  insert into public.businesses(business_id,business_name,slug,business_type,email,status)
    values(tenant,p_name,coalesce(nullif(prefix,''),'studio')||'-'||left(tenant::text,8),'salon',p_email,'active');
  insert into public.business_members(business_id,user_id,role,status) values(tenant,p_user,'owner','active');
  insert into public.salon_settings(business_id,salon_name,email) values(tenant,p_name,p_email);
  return tenant;
end $$;
revoke all on function public.start_business(uuid,text,text) from public,anon,authenticated;
grant execute on function public.start_business(uuid,text,text) to service_role;
commit;
