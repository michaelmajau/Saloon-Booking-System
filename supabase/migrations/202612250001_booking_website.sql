alter table public.businesses add column if not exists booking_website jsonb not null default '{}'::jsonb;
-- Public assets, with writes authorized by the Express owner/admin route.
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('booking-media','booking-media',true,52428800,
array['image/jpeg','image/png','image/webp','video/mp4','video/webm'])
on conflict (id) do nothing;
