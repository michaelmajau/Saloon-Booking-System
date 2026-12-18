-- Historical restore template only. Requires verified single-business source and explicit mapping.
do $$
declare b uuid := current_setting('restore.business_id')::uuid;
begin
  lock table public.businesses in share mode;
  if (select count(*) from public.businesses) <> 1 or not exists
    (select from public.businesses where business_id=b) then raise exception 'Ambiguous legacy tenant'; end if;
  update public.services set business_id=b where business_id is null;
  update public.staff set business_id=b where business_id is null;
  update public.appointments set business_id=b where business_id is null;
  update public.salon_settings set business_id=b where business_id is null;
  update public.business_expenses set business_id=b where business_id is null;
  update public.inventory_products set business_id=b where business_id is null;
  update public.inventory_movements set business_id=b where business_id is null;
  update public.pos_sales set business_id=b where business_id is null;
  update public.pos_sale_items set business_id=b where business_id is null;
  update public.walk_in_customers set business_id=b where business_id is null;
  update public.audit_logs set business_id=b where business_id is null;
  update public.staff_schedules set business_id=b where business_id is null;
  update public.staff_breaks set business_id=b where business_id is null;
  update public.staff_services set business_id=b where business_id is null;
  update public.admin_notification_preferences set business_id=b where business_id is null;
  insert into public.business_customers(business_id,customer_id)
    select b,customer_id from public.appointments where business_id=b and customer_id is not null
    union select b,registered_customer_id from public.pos_sales where business_id=b and registered_customer_id is not null
    on conflict do nothing;
end $$;
