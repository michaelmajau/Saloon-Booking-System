-- Pending. The NOT NULL and FK validations deliberately abort on incomplete legacy data.
begin;
set local lock_timeout='5s';
do $$
begin
  if not exists(select from pg_constraint where conrelid='public.appointments'::regclass
     and conname='no_double_booking' and contype='x') then
    raise exception 'Verify booking exclusion constraint before cutover';
  end if;
end $$;

-- Operational tables are server-only. Restrictive policies also constrain pre-existing
-- permissive policies if browser grants are inadvertently restored.
create schema if not exists bookify_private;
revoke all on schema bookify_private from public,anon,authenticated;
grant usage on schema bookify_private to authenticated,service_role;
create function bookify_private.is_admin(b uuid, actor uuid)
returns boolean language sql stable security invoker set search_path='' as $$
  select exists(select from public.business_members m join public.businesses t using(business_id)
    where m.business_id=b and m.user_id=actor and m.role in ('owner','admin')
      and m.status='active' and t.status='active')
$$;
revoke all on function bookify_private.is_admin(uuid,uuid) from public,anon,authenticated;
grant execute on function bookify_private.is_admin(uuid,uuid) to service_role;

create function bookify_private.current_admin(b uuid)
returns boolean language sql stable security definer set search_path='' as $$
  select bookify_private.is_admin(b,auth.uid())
$$;
revoke all on function bookify_private.current_admin(uuid) from public,anon;
grant execute on function bookify_private.current_admin(uuid) to authenticated;

do $$
declare t text;
begin
  foreach t in array array[
    'services',
    'staff',
    'appointments',
    'salon_settings',
    'business_expenses',
    'inventory_products',
    'inventory_movements',
    'pos_sales',
    'pos_sale_items',
    'walk_in_customers',
    'audit_logs',
    'staff_schedules',
    'staff_breaks',
    'staff_services',
    'admin_notification_preferences',
    'businesses','business_members','business_customers'
  ] loop
    execute format('alter table public.%I alter column business_id set not null',t);
    execute format('alter table public.%I enable row level security',t);
    execute format('revoke all on public.%I from public,anon,authenticated',t);
    execute format('create policy tenant_read on public.%I as restrictive for select to authenticated using (bookify_private.current_admin(business_id))',t);
    execute format('create policy server_insert on public.%I as restrictive for insert to authenticated,anon with check(false)',t);
    execute format('create policy server_update on public.%I as restrictive for update to authenticated,anon using(false) with check(false)',t);
    execute format('create policy server_delete on public.%I as restrictive for delete to authenticated,anon using(false)',t);
    if t <> 'businesses' then
      execute format('create index if not exists %I on public.%I(business_id)','idx_'||t||'_business_id',t);
    end if;
  end loop;
end $$;

alter table public.users enable row level security;
revoke insert,update,delete,truncate on public.users from public,anon,authenticated;
revoke update(role,user_id,email),insert(role) on public.users from public,anon,authenticated;
grant update(full_name,phone) on public.users to authenticated;
create policy profile_identity on public.users as restrictive for all to authenticated
  using(user_id=auth.uid()) with check(user_id=auth.uid());
create policy no_profile_insert on public.users as restrictive for insert to authenticated,anon with check(false);
revoke all on public.google_oauth_states,public.google_calendar_connections from public,anon,authenticated;
alter table public.google_oauth_states enable row level security;
alter table public.google_calendar_connections enable row level security;

-- Known authentication trigger. Metadata must never set a role.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  insert into public.users(user_id,full_name,email,role)
    values(new.id,coalesce(new.raw_user_meta_data->>'full_name',''),new.email,'customer');
  return new;
end $$;
revoke execute on function public.handle_new_user() from public,anon,authenticated;

-- Replace the old OAuth consumer with an atomic, invoker-only operation.
drop function if exists public.consume_google_oauth_state(text);
create function public.consume_google_oauth_state(p_state_hash text)
returns table(user_id uuid) language sql security invoker set search_path='' as $$
 delete from public.google_oauth_states s where s.state_hash=p_state_hash and s.expires_at>now()
 returning s.user_id
$$;
revoke all on function public.consume_google_oauth_state(text) from public,anon,authenticated;
grant execute on function public.consume_google_oauth_state(text) to service_role;
do $$
declare f regprocedure;
begin
 for f in select oid::regprocedure from pg_proc
   where pronamespace='public'::regnamespace and proname in
   ('require_future_appointment','rls_auto_enable','consume_google_oauth_state')
 loop
   execute format('revoke execute on function %s from public,anon,authenticated',f);
 end loop;
end $$;

-- Identity projection for appointment decoration, audit actors and staff names.
create view public.business_profiles with (security_invoker=true) as
  select links.business_id,u.user_id,u.full_name,u.email,u.phone
  from (
    select business_id,user_id from public.business_members
    union select business_id,customer_id from public.business_customers
  ) links join public.users u using(user_id);
revoke all on public.business_profiles from public,anon,authenticated;
grant select on public.business_profiles to service_role;

create unique index tenant_customers on public.business_customers(business_id,customer_id);
create unique index tenant_settings on public.salon_settings(business_id);
create unique index tenant_staff on public.staff(business_id,staff_id);
create unique index tenant_staff_identity on public.staff(business_id,user_id);
alter table public.staff drop constraint if exists staff_user_id_key;
create unique index tenant_services on public.services(business_id,service_id);
create unique index tenant_products on public.inventory_products(business_id,product_id);
create unique index tenant_walk_ins on public.walk_in_customers(business_id,customer_id);
create unique index tenant_sales on public.pos_sales(business_id,sale_id);
create unique index tenant_event_identity on public.appointments(customer_id,google_calendar_event_id)
  where google_calendar_event_id is not null;
create index if not exists idx_appointments_business_date on public.appointments(business_id,appointment_date);
create index if not exists idx_appointments_business_staff on public.appointments(business_id,staff_id,appointment_date);
create index tenant_customer_bookings on public.appointments(business_id,customer_id,appointment_date);
create index tenant_audit_time on public.audit_logs(business_id,created_at);
create index tenant_sales_time on public.pos_sales(business_id,created_at);
create index tenant_expense_date on public.business_expenses(business_id,expense_date);
create index tenant_movements on public.inventory_movements(business_id,product_id,created_at);
create index tenant_break_date on public.staff_breaks(business_id,staff_id,break_date);
create index tenant_customers_lookup on public.business_customers(customer_id,business_id);
alter table public.admin_notification_preferences drop constraint admin_notification_preferences_pkey,
  add primary key(business_id,user_id);
alter table public.staff_services drop constraint if exists staff_services_pkey,
  add primary key(business_id,staff_id,service_id);
alter table public.staff add constraint tenant_staff_user_id
  foreign key(business_id,user_id) references public.business_members(business_id,user_id);
alter table public.staff_services add constraint tenant_staff_services_staff_id
  foreign key(business_id,staff_id) references public.staff(business_id,staff_id);
alter table public.staff_services add constraint tenant_staff_services_service_id
  foreign key(business_id,service_id) references public.services(business_id,service_id);
alter table public.staff_schedules add constraint tenant_staff_schedules_staff_id
  foreign key(business_id,staff_id) references public.staff(business_id,staff_id);
alter table public.staff_breaks add constraint tenant_staff_breaks_staff_id
  foreign key(business_id,staff_id) references public.staff(business_id,staff_id);
alter table public.appointments add constraint tenant_appointments_staff_id
  foreign key(business_id,staff_id) references public.staff(business_id,staff_id);
alter table public.appointments add constraint tenant_appointments_service_id
  foreign key(business_id,service_id) references public.services(business_id,service_id);
alter table public.appointments add constraint tenant_appointments_customer_id
  foreign key(business_id,customer_id) references public.business_customers(business_id,customer_id);
alter table public.pos_sales add constraint tenant_pos_sales_registered_customer_id
  foreign key(business_id,registered_customer_id) references public.business_customers(business_id,customer_id);
alter table public.pos_sales add constraint tenant_pos_sales_walk_in_customer_id
  foreign key(business_id,walk_in_customer_id) references public.walk_in_customers(business_id,customer_id);
alter table public.pos_sale_items add constraint tenant_sale_items
  foreign key(business_id,sale_id) references public.pos_sales(business_id,sale_id);
alter table public.inventory_movements add constraint tenant_inventory_movements_sale_id
  foreign key(business_id,sale_id) references public.pos_sales(business_id,sale_id);
alter table public.inventory_movements add constraint tenant_inventory_movements_product_id
  foreign key(business_id,product_id) references public.inventory_products(business_id,product_id);
alter table public.admin_notification_preferences add constraint tenant_admin_notification_preferences_user_id
  foreign key(business_id,user_id) references public.business_members(business_id,user_id);
alter table public.inventory_movements add constraint tenant_inventory_movements_recorded_by
  foreign key(business_id,recorded_by) references public.business_members(business_id,user_id);
alter table public.pos_sales add constraint tenant_pos_sales_recorded_by
  foreign key(business_id,recorded_by) references public.business_members(business_id,user_id);
alter table public.business_expenses add constraint tenant_business_expenses_recorded_by
  foreign key(business_id,recorded_by) references public.business_members(business_id,user_id);

-- Historical receipt lines are snapshots. Validate polymorphic IDs on write only.
create function bookify_private.check_sale_item() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
  if (new.item_kind='product' and not exists(select from public.inventory_products
      where business_id=new.business_id and product_id=new.item_id))
    or (new.item_kind='service' and not exists(select from public.services
      where business_id=new.business_id and service_id=new.item_id)) then
    raise exception 'Invalid sale item';
  end if;
  return new;
end $$;
revoke all on function bookify_private.check_sale_item() from public,anon,authenticated;
create trigger tenant_item before insert or update on public.pos_sale_items
  for each row execute function bookify_private.check_sale_item();

create function public.provision_business_staff(p_business uuid,p_actor uuid,p_user uuid,p_type text,p_specialty text)
returns uuid language plpgsql security invoker set search_path='' as $$
declare id uuid;
begin
  if not bookify_private.is_admin(p_business,p_actor) or p_type not in ('barber','stylist')
    then raise exception 'Invalid invitation'; end if;
  insert into public.business_members(business_id,user_id,role,status) values(p_business,p_user,'staff','active');
  insert into public.staff(staff_id,business_id,user_id,staff_type,specialty,is_active)
    values(gen_random_uuid(),p_business,p_user,p_type,p_specialty,true) returning staff_id into id;
  return id;
end $$;
revoke all on function public.provision_business_staff(uuid,uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.provision_business_staff(uuid,uuid,uuid,text,text) to service_role;
create function public.set_staff_services(p_business uuid,p_actor uuid,p_staff uuid,p_services uuid[])
returns void language plpgsql security invoker set search_path='' as $assignment$
begin
  if not bookify_private.is_admin(p_business,p_actor) or p_services is null then
    raise exception 'Access denied' using errcode='42501';
  end if;
  perform 1 from public.staff where business_id=p_business and staff_id=p_staff for update;
  if not found or cardinality(p_services) <> (select count(*) from public.services
    where business_id=p_business and service_id=any(p_services)) then
    raise exception 'Invalid staff or services' using errcode='P0001';
  end if;
  delete from public.staff_services where business_id=p_business and staff_id=p_staff;
  insert into public.staff_services(business_id,staff_id,service_id)
    select p_business,p_staff,unnest(p_services);
end $assignment$;
revoke all on function public.set_staff_services(uuid,uuid,uuid,uuid[]) from public,anon,authenticated;
grant execute on function public.set_staff_services(uuid,uuid,uuid,uuid[]) to service_role;
commit;
