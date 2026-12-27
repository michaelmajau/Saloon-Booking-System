# BookifyKE Team Portal

## Team sign-in and Supabase setup

Both links on `/business/login` and **Copy Team Portal Link** in `/admin/team` point to `/team/login`. New staff use the owner's email invitation at `/auth/set-password`. Existing accounts with multiple active staff assignments choose a business after signing in. The current invitation endpoint still rejects duplicate email addresses. It does not grant new memberships to existing accounts. An authorized administrator must provision any additional assignment separately using the existing membership workflow.

The client checks `GET /api/businesses/me` for an active business membership with a matching active staff record, including an owner or administrator who also works appointments. The staff gate rechecks on entry and only restores a selection from those results. Every staff operation uses the existing server checks for the authenticated user, active membership, business and staff record. No new API, RLS change or database migration is needed for this login update.

1. Keep email/password enabled. Allow the deployment origin with `/auth/set-password` and `/reset-password?from=team` in Supabase redirect settings. Preserve the existing customer and business callbacks. Use the current implicit Auth link flow. Recovery starts at `/forgot-password?from=team` with the account email.
2. For phone/password, enable the Supabase Phone provider, configure an SMS provider and **enable phone confirmations before allowing phone changes**. Audit any previously auto-confirmed numbers and reverify ownership before enabling phone access. The repository has no hosted Auth configuration. See [Supabase phone changes](https://supabase.com/docs/guides/auth/phone-login/update-phone-number) and [password sign-in](https://supabase.com/docs/guides/auth/passwords).
3. After confirming the provider settings, set `VITE_TEAM_PHONE_ENROLLMENT=true` and rebuild the client to expose phone enrollment in `/staff/profile`. This flag controls the form only. Supabase enforces verification. Leave it unset for email-only deployments and disable the Phone provider there.
4. Sign in by invitation email and open **My Profile → Phone sign-in**. Enter a Kenyan mobile number or international number with country code. Supabase updates the signed-in user with `updateUser({ phone })` and confirms the SMS code with `verifyOtp` of type `phone_change`. The profile contact number never grants access. Subsequent sign-ins use the verified Auth phone and password without SMS. No sign-up or account merge occurs.
5. In staging, test delivery, wrong and expired codes, duplicate numbers and password changes. Confirm that email and phone resolve to the same Auth user ID, that an unverified number fails and that a disabled staff assignment stops working with an existing session. The local demo simulates Auth and checks phone/password with a preconfirmed fixture.

## Routes and screenshots

The signed-in layout loads inside StaffRoute and BusinessGate. The login detects active staff assignments through Supabase and the membership API. Owners and administrators can follow the business login link. Employees still require an invitation or authorized provisioning. Existing password setup and recovery routes remain in place.

[Team login](demo/staff-screenshots/login.png) at `/team/login` · [Appointment drawer](demo/staff-screenshots/appointment-drawer.png)

| Staff route | Desktop | Mobile |
| --- | --- | --- |
| `/staff/dashboard` | [Desktop](demo/staff-screenshots/dashboard.png) | [Mobile](demo/staff-screenshots/mobile-dashboard.png) |
| `/staff/appointments` | [Desktop](demo/staff-screenshots/appointments.png) | [Mobile](demo/staff-screenshots/mobile-appointments.png) |
| `/staff/calendar` | [Desktop](demo/staff-screenshots/calendar.png) | [Mobile](demo/staff-screenshots/mobile-calendar.png) |
| `/staff/customers` | [Desktop](demo/staff-screenshots/customers.png) | [Mobile](demo/staff-screenshots/mobile-customers.png) |
| `/staff/services` | [Desktop](demo/staff-screenshots/services.png) | [Mobile](demo/staff-screenshots/mobile-services.png) |
| `/staff/availability` | [Desktop](demo/staff-screenshots/availability.png) | [Mobile](demo/staff-screenshots/mobile-availability.png) |
| `/staff/earnings` | [Desktop](demo/staff-screenshots/earnings.png) | [Mobile](demo/staff-screenshots/mobile-earnings.png) |
| `/staff/performance` | [Desktop](demo/staff-screenshots/performance.png) | [Mobile](demo/staff-screenshots/mobile-performance.png) |
| `/staff/notifications` | [Desktop](demo/staff-screenshots/notifications.png) | [Mobile](demo/staff-screenshots/mobile-notifications.png) |
| `/staff/profile` | [Desktop](demo/staff-screenshots/profile.png) | [Mobile](demo/staff-screenshots/mobile-profile.png) |
| `/staff/help` | [Desktop](demo/staff-screenshots/help.png) | [Mobile](demo/staff-screenshots/mobile-help.png) |

Both `/staff` and `/staff/barber` redirect to the new overview. The extracted template was in `design-reference/src` and `design-reference/public`. Its config, demo data, staff portrait and standalone entry point stay outside the client build. No additional dependency is required.

## API and data

Every operational request uses the existing authenticated API client. The server verifies active membership, active business and the matching active employee before looking up staff records. The service role remains server-side. The team switcher resets state. Staff may see names, booking notes, payment status and services on their own visits. The portal omits customer contact fields. Name and phone updates affect the caller’s shared account. Specialty, photo, bio and preferences belong to the selected staff record.

### Existing endpoints used or updated

- `GET /api/businesses/me` supplies active businesses and staff types.
- `GET /api/staff/schedule` includes weekly business hours. Work periods intersect studio hours and shifts. No shifts means business hours apply.
- `GET /api/staff/breaks` retains date mode and adds `history=yes&offset=0`. Creation and deletion use `POST /api/staff/breaks` and `DELETE /api/staff/breaks/:id`.
- `GET /api/staff/profile` and `PATCH /api/staff/profile` read identity and save the existing editable fields plus bio and alert preferences.
- `PATCH /api/staff/appointments/:id` validates transitions, checks the prior status on write and continues to audit and sync to Google. Pending → confirmed → checked_in (Arrived) → completed. Active bookings can be marked no_show. Paid and unpaid use the existing payment action. Successful writes refresh the workspace. Owners see the same appointments on their next fetch.
- `PATCH /api/admin/staff/:id` accepts `{"showTips":true}` from the owner only. It defaults to false. The existing admin UI is unchanged. The legacy staff dashboard API now labels completed, paid service revenue as `serviceRevenue` in place of `earnings`. Tips follow the same owner permission on legacy and new staff responses. The legacy dashboard and appointment mutation omit customer email.

### Added endpoints

- `GET /api/staff/portal` supplies timezone, currency, services, online booking availability, profile extras, signed portrait URL and the latest 100 notices. No individual service links means the full catalogue, consistent with public booking.
- `GET /api/staff/visits?offset=0` returns up to 250 visits per page from a restricted projection. The client currently loads the full personal history in batches for filters, returning customers, chart comparisons and calendar navigation. Consider server aggregation for unusually large histories. It refreshes on focus, after writes and every five minutes while visible.
- `PATCH /api/staff/notifications` accepts `{"id":"<notice UUID>"}` or `{"all":true}`. Appointment assignments, changes, cancellations, staff shifts and breaks generate notices from migration time onward.
- `POST /api/admin/staff/:id/announcements` lets active managers address an active employee in their business with a title and detail. Announcement authoring and tip access configuration are API-only.
- `POST /api/staff/profile/photo` accepts a raw JPEG, PNG or WebP up to 3,000,000 bytes. Portraits are private, with one-hour signed reads. Photo and profile writes are separate and can succeed independently.

## Limits

Leave requires a request table, approval flow and integration with booking conflicts. Staff cancellation, rescheduling and a separate start status lack authorized transitions. Ask a manager for these changes. Earnings show permitted paid tips only. Payroll, payouts and commissions need an employee compensation ledger and owner controls. Service categories, ratings and dedicated customer preferences lack a source. The directory displays previous services. Service hours are booked durations of completed visits, not payroll timesheets. Pricing uses the current KES booking convention. The calendar renders business-local time while the existing public booking algorithm retains Nairobi time. The inbox refreshes with the workspace. No historical notices are invented.

## Deploy and roll back

1. Back up the target database. On staging, verify the existing tenant, booking website, onboarding and gallery migrations through `202612260002_studio_gallery.sql`. Apply [202612260003_staff_portal.sql](supabase/migrations/202612260003_staff_portal.sql) next using a migration role with Storage bucket access. Keep the new bucket private. The migration adds staff columns, a service-only view, a notice table with RLS, triggers and the portrait bucket. Existing policies remain in place.
2. Build with `npm.cmd --prefix Server run build` and `npm.cmd --prefix Client run build`. Deploy the API first, then publish Client/dist with history fallback for nested routes. Keep existing Supabase, CORS, API and redirect configuration. Verify invitation and reset URLs for the deployment origin.
3. Validate two staging employees, mail delivery, password setup and reset, Storage upload and signed retrieval, business switching, staff restrictions, and a staff update in the owner view. Grant tip visibility only when authorized. Obtain approval before applying the migration in production.
4. To roll back, restore the previous client and server. Leave additive data in place. For trigger-related problems disable staff_booking_notice, staff_hours_notice and staff_break_notice on their respective tables. Before any later schema removal export notices and profile fields and preserve portrait objects. Remove triggers before their function and delete a bucket only after preserving or clearing its objects.

## Verification

- Both production builds passed. `npm.cmd --prefix Server test` passed 39 tests with mocked HTTP and disposable PGlite.
- `node demo/start.mjs --verify` passed with local PostgreSQL, Express, Chrome and simulated Supabase Auth and REST. It runs the existing login, booking, browser and API checks plus demo/staff.mjs. It exercises two businesses, four employee logins, two detailed employee journeys, role and tenant denials, restricted customer fields, appointment completion verified through the admin appointments API, service lists, calendars, breaks, profile persistence, announcements, read state, owner tip permission and logout. Screenshots use fictional fixture accounts.
- `node demo/start.mjs --onboarding` passed including simulated invitations, password setup form access and expired-link recovery. Run separately with the local fixture stopped. See [demo prerequisites](demo/README.md).
- No hosted Supabase integration was run. Real email delivery, password changes, portrait Storage and Google synchronization remain staging checks. No production migrations or merges were performed.

## Changed files

- `Client/src/index.css`
- `Client/src/lib/business.ts`
- `Client/src/pages/BarberPage.tsx`
- `Client/src/pages/StaffDashboard.tsx`
- `Client/src/pages/TeamLogin.tsx`
- `Client/src/pages/staff/Portal.tsx`
- `Client/src/pages/staff/portal-data.ts`
- `Client/src/pages/staff/portal-pages.tsx`
- `Client/src/pages/staff/portal-ui.tsx`
- `Client/src/pages/staff/staff.css`
- `Client/src/pages/staff/team-studio.png`
- `Client/src/routePages.ts`
- `Client/src/router.tsx`
- `STAFF-PORTAL.md`
- `Server/src/index.ts`
- `Server/src/middleware/requireStaff.ts`
- `Server/src/routes/staffPortal.ts`
- `demo/seed.mjs`
- `demo/staff-screenshots/appointment-drawer.png`
- `demo/staff-screenshots/appointments.png`
- `demo/staff-screenshots/availability.png`
- `demo/staff-screenshots/calendar.png`
- `demo/staff-screenshots/customers.png`
- `demo/staff-screenshots/dashboard.png`
- `demo/staff-screenshots/earnings.png`
- `demo/staff-screenshots/help.png`
- `demo/staff-screenshots/login.png`
- `demo/staff-screenshots/mobile-appointments.png`
- `demo/staff-screenshots/mobile-availability.png`
- `demo/staff-screenshots/mobile-calendar.png`
- `demo/staff-screenshots/mobile-customers.png`
- `demo/staff-screenshots/mobile-dashboard.png`
- `demo/staff-screenshots/mobile-earnings.png`
- `demo/staff-screenshots/mobile-help.png`
- `demo/staff-screenshots/mobile-notifications.png`
- `demo/staff-screenshots/mobile-performance.png`
- `demo/staff-screenshots/mobile-profile.png`
- `demo/staff-screenshots/mobile-services.png`
- `demo/staff-screenshots/notifications.png`
- `demo/staff-screenshots/performance.png`
- `demo/staff-screenshots/profile.png`
- `demo/staff-screenshots/services.png`
- `demo/staff.mjs`
- `demo/start.mjs`
- `demo/verify.mjs`
- `supabase/migrations/202612260003_staff_portal.sql`
