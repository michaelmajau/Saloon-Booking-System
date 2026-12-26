# BookifyKE onboarding

The marketing links and /business/register redirect already lead to /get-started. GetStarted.tsx exports the recovered OnboardingPage.tsx. The original components and CSS came from b9a1367, with link corrections in d875cfc. Registration and verification follow the later 6838353, 5222525 and b6844aa flow. The booking page from d1efa2e and onboarding share StudioFront, StudioHero and the media controls in useWebsiteMedia.

The original county dropdown contained 47 names. The local interactive SVG uses [SimpleMaps Kenya](https://simplemaps.com/svg/country/ke), © Pareto Software, LLC. Retain its notice and [license](https://simplemaps.com/resources/svg-license).

## Release order

1. Review the existing migrations in your target environment. This release assumes the multi-tenant schema and 202612190001_start_business.sql are installed. Apply 202612250001_booking_website.sql if missing, then 202612260001_onboarding.sql from supabase/migrations. Use staging first. Do not replay historical tenant cutover scripts. The onboarding migration adds columns, two unique indexes and a restricted RPC. It does not run during app startup.
2. Check the existing booking-media bucket. Allow public reads and service-authorized signed uploads only. Keep the 50 MiB limit and the JPEG, PNG, WebP, MP4 and WebM allowlist. Review any independent storage policies that grant direct writes. Do not put private files in this bucket.
3. Keep SUPABASE_URL, SUPABASE_SECRET_KEY, SUPABASE_PUBLISHABLE_KEY and CLIENT_URL on the server. Set CLIENT_URL to the frontend origin. Keep VITE_API_URL, VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY on the client. Use the same Supabase project on both sides. No new variables are needed.
4. Enable email confirmation. Allow the frontend origin with /get-started, /auth/set-password and /reset-password in Supabase Auth redirect settings. Preserve existing callback and recovery URLs. Check SMTP delivery for confirmation and staff invitations using staging mailboxes.
5. Run npm ci and npm run build in Server and Client separately. Deploy Express first and then publish Client/dist using the existing Vercel project. The QR code, WhatsApp message and copy action use the current browser origin and the server-returned slug. Use the canonical production frontend origin for customer links.
6. Smoke test with a fresh verified owner, one new invitee and two browser sessions. Verify a real picture and muted MP4, replacement and removal, booking availability on a closed day, and the staff invitation link. Validate the second business cannot edit or remove the first business's media.

## Operation

- A verified account starts at business type. The browser saves drafts per account on the same device after verification. Passwords and session tokens are excluded. Drafts contain business and invitation details. Use a trusted browser. Re-select local media after reloading. The completed summary offers a separate action for registering another business.
- Complete setup calls the existing registration endpoint. A setup UUID associates retries with the authenticated owner. Business membership checks remain mandatory for scoped writes. Registration, services, invitations, settings and publishing are sequential. A failure may leave partial work. Retry in the same draft. If an invitation reaches Supabase Auth but provisioning fails before staff membership is saved, inspect the invitation before retrying. Existing accounts cannot be automatically converted into staff by email.
- The first selected category sets the supported business type. Additional categories and the monthly or annual plan preference are saved without charging the owner. Choosing Just me makes the owner bookable. Skipping team setup leaves the roster empty. Empty service assignments mean all services.
- Local files are previewed in memory. Save or Complete setup uploads them. Replaced public media is removed after the database update. Check the server logs for cleanup failures. Interrupted uploads can leave unlinked objects. Compare storage paths with live website references before any cleanup.
- Opening hours use Africa/Nairobi. Weekly hours constrain existing staff shifts and availability. Legacy businesses without weekly hours keep their existing opening and closing times.

## Local checks

Run npm test from Server. From the repository root run node demo/start.mjs --verify and node demo/start.mjs --onboarding separately. Both demo runs need the demo dependencies, Windows embedded PostgreSQL, Chrome and free ports 5199 and 55439. They start isolated databases. The onboarding fixture simulates email, invitation and image storage endpoints. It does not contact production. The verification suite regenerates demo screenshots.

## File inventory

- Client/package.json and Client/package-lock.json add qrcode.react. Client/src/assets/kenya.svg is the local map.
- Under Client/src/pages/Business, modified GetStarted.tsx, OnboardingPage.tsx, onboarding.css and BookingPage.tsx. Added KenyaMap.tsx, StudioFront.tsx and useWebsiteMedia.tsx.
- Under Client/src/pages/Admin, modified AdminSettings.tsx and WebsiteSettings.tsx.
- Modified Server/src/index.ts, Server/src/routes/businesses.ts, Server/tenant-sql.test.cjs and Server/BUSINESS_API.md. Added Server/src/services/weeklyHours.ts and supabase/migrations/202612260001_onboarding.sql.
- Modified demo/business-login.mjs, demo/seed.mjs, demo/start.mjs and demo/verify.mjs. Added demo/onboarding.mjs, demo/onboarding-fixture.mjs and this guide.
- The previously pending stale-module recovery changes in Client/src/router.tsx, Client/src/components/ModuleUnavailable.tsx and Client/vercel.json are separate from onboarding.
