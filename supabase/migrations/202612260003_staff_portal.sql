begin;

alter table public.staff
  add column show_tips boolean not null default false,
  add column portal_bio text,
  add column portal_photo text,
  add column appointment_alerts boolean not null default true,
  add column schedule_alerts boolean not null default true;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('staff-portraits','staff-portraits',false,3000000,array['image/png','image/jpeg','image/webp']);

create table public.staff_notices (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null,
  staff_id uuid not null,
  appointment_id uuid,
  kind text not null check (kind in ('Appointments','Schedule','Studio')),
  title text not null,
  detail text not null default '',
  created_at timestamptz not null default now(),
  unread boolean not null default true,
  foreign key (business_id,staff_id) references public.staff(business_id,staff_id) on delete cascade
);
create index staff_inbox on public.staff_notices(business_id,staff_id,created_at desc);
alter table public.staff_notices enable row level security;
revoke all on public.staff_notices from public,anon,authenticated;
grant select,insert,update,delete on public.staff_notices to service_role;

-- Only service-role Express handlers read the projection. No customer contact fields.
create view public.staff_visits with (security_invoker=true) as
  select a.business_id,a.staff_id,a.appointment_id,a.appointment_date,a.start_time,a.end_time,
    a.status,a.notes,a.payment_status,a.tip_amount,a.customer_id,a.service_id,
    c.full_name,s.service_name
  from public.appointments a
  left join public.business_profiles c on c.business_id=a.business_id and c.user_id=a.customer_id
  left join public.services s on s.business_id=a.business_id and s.service_id=a.service_id;
revoke all on public.staff_visits from public,anon,authenticated;
grant select on public.staff_visits to service_role;

create function public.staff_event() returns trigger language plpgsql
set search_path = '' as $$
declare
  item record;
  label text;
begin
  if tg_op='DELETE' then item:=old; else item:=new; end if;
  if tg_table_name='appointments' then
    if tg_op='UPDATE' and new.staff_id is distinct from old.staff_id then
      delete from public.staff_notices where business_id=old.business_id and staff_id=old.staff_id and appointment_id=old.appointment_id;
    end if;
    if tg_op='DELETE' then
      delete from public.staff_notices where business_id=old.business_id and staff_id=old.staff_id and appointment_id=old.appointment_id;
      return null;
    end if;
    label:=case when new.status='cancelled' then 'Appointment cancelled'
      when tg_op='INSERT' or new.staff_id is distinct from old.staff_id then 'New appointment assigned'
      else 'Appointment updated' end;
    insert into public.staff_notices(business_id,staff_id,appointment_id,kind,title,detail)
      select business_id,staff_id,new.appointment_id,'Appointments',label,
        new.appointment_date::text || ' at ' || to_char(new.start_time,'HH24:MI') || ' · ' || replace(new.status,'_',' ')
      from public.staff where business_id=new.business_id and staff_id=new.staff_id and appointment_alerts;
  else
    insert into public.staff_notices(business_id,staff_id,kind,title,detail)
      select business_id,staff_id,'Schedule',
        case when tg_table_name='staff_breaks' then 'Break updated' else 'Working hours updated' end,
        case tg_op when 'DELETE' then 'Removed' when 'INSERT' then 'Added' else 'Changed' end
          || ' · ' || to_char(item.start_time,'HH24:MI') || ' – ' || to_char(item.end_time,'HH24:MI')
      from public.staff where business_id=item.business_id and staff_id=item.staff_id and schedule_alerts;
  end if;
  return null;
end $$;
revoke all on function public.staff_event() from public,anon,authenticated;
create trigger staff_booking_notice after insert or delete or update of staff_id,status,appointment_date,start_time,end_time,service_id
  on public.appointments for each row execute function public.staff_event();
create trigger staff_hours_notice after insert or update or delete on public.staff_schedules
  for each row execute function public.staff_event();
create trigger staff_break_notice after insert or update or delete on public.staff_breaks
  for each row execute function public.staff_event();
commit;
