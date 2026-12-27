# Booking website release

## Deployment

1. Check that the existing multi-tenant, booking website (202612250001_booking_website.sql) and onboarding (202612260001_onboarding.sql) migrations are installed. Review and apply supabase/migrations/202612260002_studio_gallery.sql in staging before production. There are no changes to existing tables, authentication, business membership grants or RLS policies.
2. Check Supabase Storage. Keep booking-media public for intentionally published hero images, logos and video. The new studio-gallery bucket must be private, with a 10 MiB limit per JPG, PNG or WebP. If the bucket already exists the migration leaves it unchanged. Verify no broad storage.objects policy permits direct reads or writes. The service key stays on the Express server.
3. Run npm ci and npm run build separately in Server and Client. Deploy Express first, then Client/dist. Keep the existing Supabase, CLIENT_URL and VITE_API_URL configuration. No additional environment variables are needed.
4. Open Settings → Booking Website. Upload a photograph or MP4/WebM hero and a still fallback. Add gallery photos, title and alt text. Save and open the live preview. Confirm a second tenant cannot see unpublished records. Check a live booking with test accounts before promotion.

## Data and controls

The existing businesses.booking_website JSON stores an ordered gallery array and online service visibility choices. Each gallery record contains its object path, title, description, alt text and publication flag. The API derives the business ID from verified membership, checks the tenant prefix and signs uploads. Public reads resolve the active slug, exclude hidden slides and return one-hour signed links. A previously issued URL can remain usable for the remainder of that hour after hiding a photo. Deletion attempts to remove the private object after updating the record. Check server logs for storage cleanup failures.

The editor accepts up to 24 images per gallery. File previews are local until Save Changes or Complete setup. Re-select pending files after a reload. Settings preview opens the last saved version. Onboarding preview uses unsaved media. The studio name opens the information panel with team, contact details, hours and sign-in links.

## Files

- Client/src/pages/Business/BookingPage.tsx, StudioFront.tsx, StudioHero.tsx and studio.css implement the public website and use the existing Appointment component.
- Client/src/pages/Business/WebsiteEditor.tsx and useWebsiteMedia.tsx provide shared controls for OnboardingPage.tsx and Client/src/pages/Admin/WebsiteSettings.tsx. AdminSettings.tsx adds the tab.
- Client/package.json and package-lock.json include locally bundled Cormorant Garamond and Manrope fonts.
- Server/src/routes/businesses.ts and Server/src/index.ts handle publication, uploads and online availability.
- demo/seed.mjs, onboarding-fixture.mjs, onboarding.mjs and verify.mjs cover the disposable database, storage simulator and browser checks.

Run npm test in Server. From the repository root run node demo/start.mjs --verify and node demo/start.mjs --onboarding separately. The local suites use disposable PostgreSQL and simulated authentication and storage. Verify real storage policies, video playback and delivery in staging.
