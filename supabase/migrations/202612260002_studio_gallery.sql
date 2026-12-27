-- Ordered gallery metadata lives in businesses.booking_website, protected by
-- the existing business grants. Only the API signs reads and uploads.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('studio-gallery','studio-gallery',false,10485760,array['image/jpeg','image/png','image/webp'])
on conflict(id) do nothing;
