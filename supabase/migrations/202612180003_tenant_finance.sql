begin;
drop function if exists public.admin_finance_summary(date,date);
drop function if exists public.record_pos_sale(uuid,uuid,uuid,text,uuid,jsonb);
drop function if exists public.adjust_inventory(uuid,integer,text,uuid);
drop view public.admin_customer_directory;
drop view public.admin_transaction_ledger;
create function public.adjust_inventory(p_business uuid,p_product uuid, p_quantity integer, p_reason text, p_actor uuid)
returns public.inventory_products language plpgsql set search_path = '' as $$
declare product public.inventory_products;
begin
  if not bookify_private.is_admin(p_business,p_actor) then raise exception 'Access denied' using errcode='42501'; end if;
  update public.inventory_products set stock = stock + p_quantity
  where business_id=p_business and product_id = p_product and stock::bigint + p_quantity between 0 and 2147483647
  returning * into product;
  if not found then raise exception 'Product unavailable or stock adjustment out of range' using errcode = 'P0001'; end if;
  insert into public.inventory_movements(business_id,product_id, quantity, reason, recorded_by)
    values (p_business,p_product, p_quantity, p_reason, p_actor);
  return product;
end;
$$;

create function public.record_pos_sale(p_business uuid,p_id uuid, p_registered uuid, p_walk_in uuid, p_method text, p_actor uuid, p_items jsonb)
returns public.pos_sales language plpgsql set search_path = '' as $$
declare
  sale public.pos_sales;
  item record;
  item_name text;
  price numeric;
begin
  if not bookify_private.is_admin(p_business,p_actor) then raise exception 'Access denied' using errcode='42501'; end if;
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) not between 1 and 50 then
    raise exception 'Invalid sale items' using errcode = 'P0001';
  end if;
  if p_registered is not null and not exists (
    select 1 from public.business_customers where business_id=p_business and customer_id=p_registered
  ) then raise exception 'Customer unavailable' using errcode = 'P0001'; end if;

  if p_walk_in is not null and not exists (select from public.walk_in_customers
    where business_id=p_business and customer_id=p_walk_in) then raise exception 'Customer unavailable'; end if;
  insert into public.pos_sales(business_id,sale_id, registered_customer_id, walk_in_customer_id, payment_method, recorded_by, total)
    values (p_business,p_id, p_registered, p_walk_in, p_method, p_actor, 0)
    returning * into sale;

  -- Lock stock in a consistent order to serialize concurrent checkouts.
  for item in select * from jsonb_to_recordset(p_items) as x(kind text, id uuid, quantity integer) order by kind, id
  loop
    if item.quantity is null or item.quantity not between 1 and 1000 then
      raise exception 'Invalid quantity' using errcode = 'P0001';
    end if;
    case item.kind
      when 'product' then
        update public.inventory_products set stock = stock - item.quantity
          where business_id=p_business and product_id = item.id and is_active and selling_price is not null and stock >= item.quantity
          returning name, selling_price into item_name, price;
        if not found then raise exception 'Product unavailable or insufficient stock' using errcode = 'P0001'; end if;
        insert into public.inventory_movements(business_id,product_id, quantity, reason, sale_id, recorded_by)
          values (p_business,item.id, -item.quantity, 'POS sale', p_id, p_actor);
      when 'service' then
        select service_name, services.price into item_name, price from public.services where business_id=p_business and service_id = item.id;
        if not found then raise exception 'Service unavailable' using errcode = 'P0001'; end if;
      else raise exception 'Invalid item type' using errcode = 'P0001';
    end case;
    insert into public.pos_sale_items(business_id,sale_id, item_kind, item_id, item_name, quantity, unit_price)
      values (p_business,p_id, item.kind, item.id, item_name, item.quantity, price);
  end loop;

  update public.pos_sales set total = (
    select sum(quantity * unit_price) from public.pos_sale_items where business_id=p_business and sale_id = p_id
  ) where business_id=p_business and sale_id = p_id returning * into sale;
  return sale;
end;
$$;

create view public.admin_transaction_ledger with (security_invoker = true) as
  select business_id, sale_id as reference, 'pos'::text as source, created_at,
    (created_at at time zone 'Africa/Nairobi')::date as transaction_date, total as amount,
    payment_method, 'paid'::text as payment_status, registered_customer_id, walk_in_customer_id
  from public.pos_sales
  union all
  select business_id, appointment_id, 'appointment', created_at, appointment_date, coalesce(total_amount, 0),
    null::text, coalesce(payment_status, 'unpaid'), customer_id, null::uuid
  from public.appointments where status not in ('cancelled', 'no_show') or payment_status in ('paid', 'refunded');

create view public.admin_customer_directory with (security_invoker = true) as
  select bc.business_id, u.user_id as customer_id, 'registered'::text as kind, full_name, email::text, phone::text,
    (select count(*) from public.appointments a where a.business_id=bc.business_id and a.customer_id = u.user_id and a.status = 'completed') as visits,
    coalesce((select sum(amount) from public.admin_transaction_ledger t where t.business_id=bc.business_id and t.registered_customer_id = u.user_id and t.payment_status = 'paid'), 0) as lifetime_value
  from public.business_customers bc join public.users u on u.user_id=bc.customer_id
  union all
  select c.business_id, customer_id, 'walk_in', full_name, email, phone, 0::bigint,
    coalesce((select sum(amount) from public.admin_transaction_ledger t where t.business_id=c.business_id and t.walk_in_customer_id = c.customer_id and t.payment_status = 'paid'), 0)
  from public.walk_in_customers c;

create function public.admin_finance_summary(p_business uuid,p_actor uuid,p_from date, p_to date)
returns table(gross_revenue numeric, total_expenses numeric, net_income numeric, outstanding numeric)
language sql stable set search_path = '' as $$
  with ledger as (
    select coalesce(sum(amount) filter (where payment_status = 'paid'), 0) as paid,
      coalesce(sum(amount) filter (where payment_status = 'unpaid'), 0) as unpaid
    from public.admin_transaction_ledger where business_id=p_business and transaction_date between p_from and p_to
  ), expenses as (
    select coalesce(sum(amount), 0) as spent from public.business_expenses where business_id=p_business and expense_date between p_from and p_to
  )
  select paid, spent, paid - spent, unpaid from ledger cross join expenses
    where bookify_private.is_admin(p_business,p_actor);
$$;

revoke all on public.admin_transaction_ledger, public.admin_customer_directory from public, anon, authenticated;
grant select on public.admin_transaction_ledger, public.admin_customer_directory to service_role;
revoke all on function public.adjust_inventory(uuid,uuid, integer, text, uuid),
  public.record_pos_sale(uuid,uuid, uuid, uuid, text, uuid, jsonb), public.admin_finance_summary(uuid,uuid,date, date)
  from public, anon, authenticated;
grant execute on function public.adjust_inventory(uuid,uuid, integer, text, uuid),
  public.record_pos_sale(uuid,uuid, uuid, uuid, text, uuid, jsonb), public.admin_finance_summary(uuid,uuid,date, date)
  to service_role;

commit;
