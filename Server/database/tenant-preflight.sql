-- Run separately in a trusted SQL console. This script only reads catalogs and aggregate counts.
begin transaction read only;
select to_regclass('supabase_migrations.schema_migrations') as migration_history;
-- If present and authorized, inspect version and name only in a separate read-only session.
-- select version, name from supabase_migrations.schema_migrations order by version;
select c.relname, c.relrowsecurity, c.relforcerowsecurity from pg_class c
where c.relnamespace='public'::regnamespace and c.relkind in ('r','v') order by 1;
select table_name,column_name,data_type,is_nullable,column_default
from information_schema.columns where table_schema='public'
  and (column_name='business_id' or table_name in ('businesses','business_members','business_customers','google_oauth_states'))
order by table_name,ordinal_position;
select conrelid::regclass,conname,pg_get_constraintdef(oid),convalidated from pg_constraint
  where connamespace='public'::regnamespace order by 1,2;
select tablename,indexname,indexdef from pg_indexes where schemaname='public' order by 1,2;
select schemaname,tablename,policyname,roles,cmd,qual,with_check from pg_policies where schemaname='public';
select table_name,grantee,privilege_type from information_schema.table_privileges
  where table_schema='public' and grantee in ('anon','authenticated','PUBLIC','service_role');
select table_name,column_name,grantee,privilege_type from information_schema.column_privileges
  where table_schema='public' and grantee in ('anon','authenticated','PUBLIC') and privilege_type in ('UPDATE','INSERT');
select p.oid::regprocedure,p.prosecdef,p.proconfig,p.proacl,
  has_function_privilege('anon',p.oid,'EXECUTE') as anonymous_execute,
  has_function_privilege('authenticated',p.oid,'EXECUTE') as user_execute
from pg_proc p where p.pronamespace='public'::regnamespace and (p.prosecdef or p.proname in
 ('handle_new_user','consume_google_oauth_state','adjust_inventory','record_pos_sale','admin_finance_summary',
  'register_business','update_business_profile','require_future_appointment','rls_auto_enable','set_staff_services'));
select tgrelid::regclass,tgname,tgfoid::regprocedure from pg_trigger where not tgisinternal
  and (tgrelid='auth.users'::regclass or tgrelid in (select oid from pg_class where relnamespace='public'::regnamespace));
select status,count(*) from public.businesses group by status;
select role,status,count(*) from public.business_members group by role,status;
select 'services' as relation,count(*) as missing_ids from public.services where business_id is null
union all
select 'staff' as relation,count(*) as missing_ids from public.staff where business_id is null
union all
select 'appointments' as relation,count(*) as missing_ids from public.appointments where business_id is null
union all
select 'salon_settings' as relation,count(*) as missing_ids from public.salon_settings where business_id is null
union all
select 'business_expenses' as relation,count(*) as missing_ids from public.business_expenses where business_id is null
union all
select 'inventory_products' as relation,count(*) as missing_ids from public.inventory_products where business_id is null
union all
select 'inventory_movements' as relation,count(*) as missing_ids from public.inventory_movements where business_id is null
union all
select 'pos_sales' as relation,count(*) as missing_ids from public.pos_sales where business_id is null
union all
select 'pos_sale_items' as relation,count(*) as missing_ids from public.pos_sale_items where business_id is null
union all
select 'walk_in_customers' as relation,count(*) as missing_ids from public.walk_in_customers where business_id is null
union all
select 'audit_logs' as relation,count(*) as missing_ids from public.audit_logs where business_id is null
union all
select 'staff_schedules' as relation,count(*) as missing_ids from public.staff_schedules where business_id is null
union all
select 'staff_breaks' as relation,count(*) as missing_ids from public.staff_breaks where business_id is null
union all
select 'staff_services' as relation,count(*) as missing_ids from public.staff_services where business_id is null
union all
select 'admin_notification_preferences' as relation,count(*) as missing_ids from public.admin_notification_preferences where business_id is null;

-- All mismatch counts should be zero. Do not infer missing links from a global role.
select 'staff.user_id' as link,count(*) as mismatches from public.staff x
where x.user_id is not null and not exists (select from public.business_members y where y.business_id=x.business_id and y.user_id=x.user_id)
union all
select 'staff_services.staff_id' as link,count(*) as mismatches from public.staff_services x
where x.staff_id is not null and not exists (select from public.staff y where y.business_id=x.business_id and y.staff_id=x.staff_id)
union all
select 'staff_services.service_id' as link,count(*) as mismatches from public.staff_services x
where x.service_id is not null and not exists (select from public.services y where y.business_id=x.business_id and y.service_id=x.service_id)
union all
select 'staff_schedules.staff_id' as link,count(*) as mismatches from public.staff_schedules x
where x.staff_id is not null and not exists (select from public.staff y where y.business_id=x.business_id and y.staff_id=x.staff_id)
union all
select 'staff_breaks.staff_id' as link,count(*) as mismatches from public.staff_breaks x
where x.staff_id is not null and not exists (select from public.staff y where y.business_id=x.business_id and y.staff_id=x.staff_id)
union all
select 'appointments.staff_id' as link,count(*) as mismatches from public.appointments x
where x.staff_id is not null and not exists (select from public.staff y where y.business_id=x.business_id and y.staff_id=x.staff_id)
union all
select 'appointments.service_id' as link,count(*) as mismatches from public.appointments x
where x.service_id is not null and not exists (select from public.services y where y.business_id=x.business_id and y.service_id=x.service_id)
union all
select 'appointments.customer_id' as link,count(*) as mismatches from public.appointments x
where x.customer_id is not null and not exists (select from public.business_customers y where y.business_id=x.business_id and y.customer_id=x.customer_id)
union all
select 'pos_sales.registered_customer_id' as link,count(*) as mismatches from public.pos_sales x
where x.registered_customer_id is not null and not exists (select from public.business_customers y where y.business_id=x.business_id and y.customer_id=x.registered_customer_id)
union all
select 'pos_sales.walk_in_customer_id' as link,count(*) as mismatches from public.pos_sales x
where x.walk_in_customer_id is not null and not exists (select from public.walk_in_customers y where y.business_id=x.business_id and y.customer_id=x.walk_in_customer_id)
union all
select 'pos_sale_items.sale_id' as link,count(*) as mismatches from public.pos_sale_items x
where x.sale_id is not null and not exists (select from public.pos_sales y where y.business_id=x.business_id and y.sale_id=x.sale_id)
union all
select 'inventory_movements.sale_id' as link,count(*) as mismatches from public.inventory_movements x
where x.sale_id is not null and not exists (select from public.pos_sales y where y.business_id=x.business_id and y.sale_id=x.sale_id)
union all
select 'inventory_movements.product_id' as link,count(*) as mismatches from public.inventory_movements x
where x.product_id is not null and not exists (select from public.inventory_products y where y.business_id=x.business_id and y.product_id=x.product_id)
union all
select 'admin_notification_preferences.user_id' as link,count(*) as mismatches from public.admin_notification_preferences x
where x.user_id is not null and not exists (select from public.business_members y where y.business_id=x.business_id and y.user_id=x.user_id)
union all
select 'inventory_movements.recorded_by' as link,count(*) as mismatches from public.inventory_movements x
where x.recorded_by is not null and not exists (select from public.business_members y where y.business_id=x.business_id and y.user_id=x.recorded_by)
union all
select 'pos_sales.recorded_by' as link,count(*) as mismatches from public.pos_sales x
where x.recorded_by is not null and not exists (select from public.business_members y where y.business_id=x.business_id and y.user_id=x.recorded_by)
union all
select 'business_expenses.recorded_by' as link,count(*) as mismatches from public.business_expenses x
where x.recorded_by is not null and not exists (select from public.business_members y where y.business_id=x.business_id and y.user_id=x.recorded_by);
select count(*) as duplicate_slugs from (select lower(slug) from public.businesses group by 1 having count(*)>1) d;
select count(*) as duplicate_settings from (select business_id from public.salon_settings group by 1 having count(*)>1) d;
select count(*) as duplicate_calendar_ids from (select customer_id,google_calendar_event_id from public.appointments
 where google_calendar_event_id is not null group by 1,2 having count(*)>1) d;
select count(*) as mismatched_receipt_items from public.pos_sale_items i
where (i.item_kind='product' and exists(select from public.inventory_products p where p.product_id=i.item_id and p.business_id<>i.business_id))
   or (i.item_kind='service' and exists(select from public.services s where s.service_id=i.item_id and s.business_id<>i.business_id));
rollback;
