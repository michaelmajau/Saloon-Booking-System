-- Historical nullable columns observed via PostgREST.
begin;
alter table public.services add column business_id uuid references public.businesses(business_id);
alter table public.staff add column business_id uuid references public.businesses(business_id);
alter table public.appointments add column business_id uuid references public.businesses(business_id);
alter table public.salon_settings add column business_id uuid references public.businesses(business_id);
alter table public.business_expenses add column business_id uuid references public.businesses(business_id);
alter table public.inventory_products add column business_id uuid references public.businesses(business_id);
alter table public.inventory_movements add column business_id uuid references public.businesses(business_id);
alter table public.pos_sales add column business_id uuid references public.businesses(business_id);
alter table public.pos_sale_items add column business_id uuid references public.businesses(business_id);
alter table public.walk_in_customers add column business_id uuid references public.businesses(business_id);
alter table public.audit_logs add column business_id uuid references public.businesses(business_id);
alter table public.staff_schedules add column business_id uuid references public.businesses(business_id);
alter table public.staff_breaks add column business_id uuid references public.businesses(business_id);
alter table public.staff_services add column business_id uuid references public.businesses(business_id);
alter table public.admin_notification_preferences add column business_id uuid references public.businesses(business_id);
commit;
