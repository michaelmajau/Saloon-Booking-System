alter table public.appointments add column if not exists customer_phone text;

-- Apply to the existing Supabase database before relying on concurrent booking protection.
create extension if not exists btree_gist;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'appointments_staff_time_no_overlap'
      and conrelid = 'public.appointments'::regclass
  ) then
    alter table public.appointments
      add constraint appointments_staff_time_no_overlap
      exclude using gist (
        staff_id with =,
        tsrange(appointment_date + start_time, appointment_date + end_time, '[)') with &&
      )
      where (status not in ('cancelled', 'no_show'));
  end if;
end
$$;

create or replace function public.require_future_appointment()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.appointment_date + new.start_time <=
    (clock_timestamp() at time zone 'Africa/Nairobi') then
    raise exception 'Appointment start must be in the future (Nairobi time)' using errcode = '23514';
  end if;
  return new;
end;
$$;

drop trigger if exists appointments_require_future_start on public.appointments;
create trigger appointments_require_future_start
before insert or update of appointment_date, start_time on public.appointments
for each row execute function public.require_future_appointment();
