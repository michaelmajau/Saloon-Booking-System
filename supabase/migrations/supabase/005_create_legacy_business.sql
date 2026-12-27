-- Historical single-business bootstrap template only. Supply reviewed values in a scratch restore.
-- Never recreate the production identity or infer ownership from users.role.
do $$
declare b uuid := current_setting('restore.business_id')::uuid;
begin
  if exists(select from public.businesses) then raise exception 'Expected empty businesses'; end if;
  insert into public.businesses(business_id,business_name,slug,business_type,status)
    values (b,current_setting('restore.name'),current_setting('restore.slug'),'salon','pending');
  insert into public.business_members(business_id,user_id,role)
    values (b,current_setting('restore.owner_id')::uuid,'owner');
  insert into public.business_members(business_id,user_id,role)
    select b,user_id,'staff' from public.staff where is_active
    on conflict (business_id,user_id) do nothing;
end $$;
