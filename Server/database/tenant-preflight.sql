-- Run in a trusted Supabase SQL Editor session with visibility across all tenants.
-- If only the last result is visible, select and run individual report queries.
-- On partially migrated schemas, inspect catalog reports first. Integrity checks
-- require the tenant tables and business_id columns to exist.
begin transaction read only;

-- Migration history availability
select to_regclass('supabase_migrations.schema_migrations') as migration_history;
-- If present and authorized, inspect version and name only in a separate read-only session.
-- select version, name from supabase_migrations.schema_migrations order by version;

-- RLS configuration
select c.relname, c.relrowsecurity, c.relforcerowsecurity from pg_class c
where c.relnamespace='public'::regnamespace and c.relkind in ('r','v') order by 1;

-- Migration compatibility and existing constraints
select table_name,column_name,data_type,is_nullable,column_default
from information_schema.columns where table_schema='public'
  and (column_name='business_id' or table_name in ('businesses','business_members','business_customers','google_oauth_states'))
order by table_name,ordinal_position;
select conrelid::regclass,conname,pg_get_constraintdef(oid),convalidated from pg_constraint
  where connamespace='public'::regnamespace order by 1,2;
select tablename,indexname,indexdef from pg_indexes where schemaname='public' order by 1,2;

-- Policies and grants
select schemaname,tablename,policyname,roles,cmd,qual,with_check from pg_policies where schemaname='public';
select table_name,grantee,privilege_type from information_schema.table_privileges
  where table_schema='public' and grantee in ('anon','authenticated','PUBLIC','service_role');
select table_name,column_name,grantee,privilege_type from information_schema.column_privileges
  where table_schema='public' and grantee in ('anon','authenticated','PUBLIC') and privilege_type in ('UPDATE','INSERT');

-- Function permissions
select p.oid::regprocedure,p.prosecdef,p.proconfig,p.proacl,
  has_function_privilege('anon',p.oid,'EXECUTE') as anonymous_execute,
  has_function_privilege('authenticated',p.oid,'EXECUTE') as user_execute
from pg_proc p where p.pronamespace='public'::regnamespace and (p.prosecdef or p.proname in
 ('handle_new_user','consume_google_oauth_state','adjust_inventory','record_pos_sale','admin_finance_summary',
  'register_business','update_business_profile','require_future_appointment','rls_auto_enable','set_staff_services'));

-- Existing triggers
select tgrelid::regclass,tgname,tgfoid::regprocedure from pg_trigger where not tgisinternal
  and (tgrelid='auth.users'::regclass or tgrelid in (select oid from pg_class where relnamespace='public'::regnamespace));

-- Business and membership statuses
select status,count(*) from public.businesses group by status;
select role,status,count(*) from public.business_members group by role,status;

-- Integrity report. Counts are affected rows, or groups for duplicate keys.
-- Checks can overlap. Membership checks include historical inactive members.
with checks(check_name, issue_count) as (
  select 'business_members.missing_business_id', count(*) from public.business_members where business_id is null
  union all
  select 'business_customers.missing_business_id', count(*) from public.business_customers where business_id is null
  union all
  select 'services.missing_business_id', count(*) from public.services where business_id is null
  union all
  select 'staff.missing_business_id', count(*) from public.staff where business_id is null
  union all
  select 'appointments.missing_business_id', count(*) from public.appointments where business_id is null
  union all
  select 'salon_settings.missing_business_id', count(*) from public.salon_settings where business_id is null
  union all
  select 'business_expenses.missing_business_id', count(*) from public.business_expenses where business_id is null
  union all
  select 'inventory_products.missing_business_id', count(*) from public.inventory_products where business_id is null
  union all
  select 'inventory_movements.missing_business_id', count(*) from public.inventory_movements where business_id is null
  union all
  select 'pos_sales.missing_business_id', count(*) from public.pos_sales where business_id is null
  union all
  select 'pos_sale_items.missing_business_id', count(*) from public.pos_sale_items where business_id is null
  union all
  select 'walk_in_customers.missing_business_id', count(*) from public.walk_in_customers where business_id is null
  union all
  select 'audit_logs.missing_business_id', count(*) from public.audit_logs where business_id is null
  union all
  select 'staff_schedules.missing_business_id', count(*) from public.staff_schedules where business_id is null
  union all
  select 'staff_breaks.missing_business_id', count(*) from public.staff_breaks where business_id is null
  union all
  select 'staff_services.missing_business_id', count(*) from public.staff_services where business_id is null
  union all
  select 'admin_notification_preferences.missing_business_id', count(*) from public.admin_notification_preferences where business_id is null
  union all
  select 'business_members.orphan_business', count(*) from public.business_members x
  where x.business_id is not null and not exists (
    select 1 from public.businesses b where b.business_id=x.business_id)
  union all
  select 'business_customers.orphan_business', count(*) from public.business_customers x
  where x.business_id is not null and not exists (
    select 1 from public.businesses b where b.business_id=x.business_id)
  union all
  select 'services.orphan_business', count(*) from public.services x
  where x.business_id is not null and not exists (
    select 1 from public.businesses b where b.business_id=x.business_id)
  union all
  select 'staff.orphan_business', count(*) from public.staff x
  where x.business_id is not null and not exists (
    select 1 from public.businesses b where b.business_id=x.business_id)
  union all
  select 'appointments.orphan_business', count(*) from public.appointments x
  where x.business_id is not null and not exists (
    select 1 from public.businesses b where b.business_id=x.business_id)
  union all
  select 'salon_settings.orphan_business', count(*) from public.salon_settings x
  where x.business_id is not null and not exists (
    select 1 from public.businesses b where b.business_id=x.business_id)
  union all
  select 'business_expenses.orphan_business', count(*) from public.business_expenses x
  where x.business_id is not null and not exists (
    select 1 from public.businesses b where b.business_id=x.business_id)
  union all
  select 'inventory_products.orphan_business', count(*) from public.inventory_products x
  where x.business_id is not null and not exists (
    select 1 from public.businesses b where b.business_id=x.business_id)
  union all
  select 'inventory_movements.orphan_business', count(*) from public.inventory_movements x
  where x.business_id is not null and not exists (
    select 1 from public.businesses b where b.business_id=x.business_id)
  union all
  select 'pos_sales.orphan_business', count(*) from public.pos_sales x
  where x.business_id is not null and not exists (
    select 1 from public.businesses b where b.business_id=x.business_id)
  union all
  select 'pos_sale_items.orphan_business', count(*) from public.pos_sale_items x
  where x.business_id is not null and not exists (
    select 1 from public.businesses b where b.business_id=x.business_id)
  union all
  select 'walk_in_customers.orphan_business', count(*) from public.walk_in_customers x
  where x.business_id is not null and not exists (
    select 1 from public.businesses b where b.business_id=x.business_id)
  union all
  select 'audit_logs.orphan_business', count(*) from public.audit_logs x
  where x.business_id is not null and not exists (
    select 1 from public.businesses b where b.business_id=x.business_id)
  union all
  select 'staff_schedules.orphan_business', count(*) from public.staff_schedules x
  where x.business_id is not null and not exists (
    select 1 from public.businesses b where b.business_id=x.business_id)
  union all
  select 'staff_breaks.orphan_business', count(*) from public.staff_breaks x
  where x.business_id is not null and not exists (
    select 1 from public.businesses b where b.business_id=x.business_id)
  union all
  select 'staff_services.orphan_business', count(*) from public.staff_services x
  where x.business_id is not null and not exists (
    select 1 from public.businesses b where b.business_id=x.business_id)
  union all
  select 'admin_notification_preferences.orphan_business', count(*) from public.admin_notification_preferences x
  where x.business_id is not null and not exists (
    select 1 from public.businesses b where b.business_id=x.business_id)
  union all
  select 'users.orphan_user_id', count(*) from public.users x
  where not exists (select 1 from auth.users y where y.id=x.user_id)
  union all
  select 'business_members.orphan_user_id', count(*) from public.business_members x
  where not exists (select 1 from auth.users y where y.id=x.user_id)
  union all
  select 'business_customers.orphan_customer_id', count(*) from public.business_customers x
  where not exists (select 1 from public.users y where y.user_id=x.customer_id)
  union all
  select 'staff.orphan_user_id', count(*) from public.staff x
  where not exists (select 1 from public.users y where y.user_id=x.user_id)
  union all
  select 'audit_logs.orphan_user_id', count(*) from public.audit_logs x
  where x.user_id is not null and not exists (select 1 from auth.users y where y.id=x.user_id)
  union all
  select 'staff.user_id.missing_or_cross_business', count(*) from public.staff x
  where not exists (
    select 1 from public.business_members y where y.business_id=x.business_id and y.user_id=x.user_id)
  union all
  select 'staff_services.staff_id.missing_or_cross_business', count(*) from public.staff_services x
  where not exists (
    select 1 from public.staff y where y.business_id=x.business_id and y.staff_id=x.staff_id)
  union all
  select 'staff_services.service_id.missing_or_cross_business', count(*) from public.staff_services x
  where not exists (
    select 1 from public.services y where y.business_id=x.business_id and y.service_id=x.service_id)
  union all
  select 'staff_schedules.staff_id.missing_or_cross_business', count(*) from public.staff_schedules x
  where not exists (
    select 1 from public.staff y where y.business_id=x.business_id and y.staff_id=x.staff_id)
  union all
  select 'staff_breaks.staff_id.missing_or_cross_business', count(*) from public.staff_breaks x
  where not exists (
    select 1 from public.staff y where y.business_id=x.business_id and y.staff_id=x.staff_id)
  union all
  select 'appointments.staff_id.missing_or_cross_business', count(*) from public.appointments x
  where not exists (
    select 1 from public.staff y where y.business_id=x.business_id and y.staff_id=x.staff_id)
  union all
  select 'appointments.service_id.missing_or_cross_business', count(*) from public.appointments x
  where not exists (
    select 1 from public.services y where y.business_id=x.business_id and y.service_id=x.service_id)
  union all
  select 'appointments.customer_id.missing_or_cross_business', count(*) from public.appointments x
  where not exists (
    select 1 from public.business_customers y where y.business_id=x.business_id and y.customer_id=x.customer_id)
  union all
  select 'pos_sales.registered_customer_id.missing_or_cross_business', count(*) from public.pos_sales x
  where x.registered_customer_id is not null and not exists (
    select 1 from public.business_customers y where y.business_id=x.business_id and y.customer_id=x.registered_customer_id)
  union all
  select 'pos_sales.walk_in_customer_id.missing_or_cross_business', count(*) from public.pos_sales x
  where x.walk_in_customer_id is not null and not exists (
    select 1 from public.walk_in_customers y where y.business_id=x.business_id and y.customer_id=x.walk_in_customer_id)
  union all
  select 'pos_sale_items.sale_id.missing_or_cross_business', count(*) from public.pos_sale_items x
  where not exists (
    select 1 from public.pos_sales y where y.business_id=x.business_id and y.sale_id=x.sale_id)
  union all
  select 'inventory_movements.sale_id.missing_or_cross_business', count(*) from public.inventory_movements x
  where x.sale_id is not null and not exists (
    select 1 from public.pos_sales y where y.business_id=x.business_id and y.sale_id=x.sale_id)
  union all
  select 'inventory_movements.product_id.missing_or_cross_business', count(*) from public.inventory_movements x
  where not exists (
    select 1 from public.inventory_products y where y.business_id=x.business_id and y.product_id=x.product_id)
  union all
  select 'admin_notification_preferences.user_id.missing_or_cross_business', count(*) from public.admin_notification_preferences x
  where not exists (
    select 1 from public.business_members y where y.business_id=x.business_id and y.user_id=x.user_id)
  union all
  select 'inventory_movements.recorded_by.missing_or_cross_business', count(*) from public.inventory_movements x
  where x.recorded_by is not null and not exists (
    select 1 from public.business_members y where y.business_id=x.business_id and y.user_id=x.recorded_by)
  union all
  select 'pos_sales.recorded_by.missing_or_cross_business', count(*) from public.pos_sales x
  where x.recorded_by is not null and not exists (
    select 1 from public.business_members y where y.business_id=x.business_id and y.user_id=x.recorded_by)
  union all
  select 'business_expenses.recorded_by.missing_or_cross_business', count(*) from public.business_expenses x
  where x.recorded_by is not null and not exists (
    select 1 from public.business_members y where y.business_id=x.business_id and y.user_id=x.recorded_by)
  union all
  select 'pos_sales.conflicting_customers', count(*) from public.pos_sales
  where registered_customer_id is not null and walk_in_customer_id is not null
  union all
  select 'pos_sales.no_receipt_items', count(*) from public.pos_sales s
  where not exists (select 1 from public.pos_sale_items i
    where i.business_id=s.business_id and i.sale_id=s.sale_id)
  union all
  select 'pos_sale_items.invalid_kind', count(*) from public.pos_sale_items where item_kind is null or item_kind not in ('product','service')
  union all
  select 'pos_sale_items.product.missing_or_cross_business', count(*) from public.pos_sale_items i
  where i.item_kind='product' and not exists (
    select 1 from public.inventory_products p where p.business_id=i.business_id and p.product_id=i.item_id)
  union all
  select 'pos_sale_items.service.missing_or_cross_business', count(*) from public.pos_sale_items i
  where i.item_kind='service' and not exists (
    select 1 from public.services p where p.business_id=i.business_id and p.service_id=i.item_id)
  union all
  select 'businesses.duplicate_slug', count(*) from (
    select lower(slug) from public.businesses
    group by lower(slug) having count(*) > 1
  ) duplicates
  union all
  select 'salon_settings.duplicate_business_id', count(*) from (
    select business_id from public.salon_settings
    group by business_id having count(*) > 1
  ) duplicates
  union all
  select 'business_members.duplicate_business_id_user_id', count(*) from (
    select business_id,user_id from public.business_members
    group by business_id,user_id having count(*) > 1
  ) duplicates
  union all
  select 'business_customers.duplicate_business_id_customer_id', count(*) from (
    select business_id,customer_id from public.business_customers
    group by business_id,customer_id having count(*) > 1
  ) duplicates
  union all
  select 'staff.duplicate_business_id_user_id', count(*) from (
    select business_id,user_id from public.staff
    group by business_id,user_id having count(*) > 1
  ) duplicates
  union all
  select 'staff_services.duplicate_business_id_staff_id_service_id', count(*) from (
    select business_id,staff_id,service_id from public.staff_services
    group by business_id,staff_id,service_id having count(*) > 1
  ) duplicates
  union all
  select 'admin_notification_preferences.duplicate_business_id_user_id', count(*) from (
    select business_id,user_id from public.admin_notification_preferences
    group by business_id,user_id having count(*) > 1
  ) duplicates
  union all
  select 'appointments.duplicate_customer_id_google_calendar_event_id', count(*) from (
    select customer_id,google_calendar_event_id from public.appointments where google_calendar_event_id is not null
    group by customer_id,google_calendar_event_id having count(*) > 1
  ) duplicates
)
select check_name, issue_count,
       case when issue_count = 0 then 'PASS' else 'FAIL' end as status
from checks
order by issue_count desc, check_name;

rollback;
