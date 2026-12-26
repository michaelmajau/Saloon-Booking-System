# BookifyKE tenant cutover

Registration is closed in the router and API. The database draft removes the earlier registration RPC. The existing owner, staff and customer dashboard components remain in use.

## Evidence and migration order

Read-only PostgREST inspection on 18 December 2026 showed the businesses, business_members and business_customers tables and all fifteen nullable operational business_id columns with business foreign keys. The two admin views lacked business_id. The RPC list included the old finance, inventory, sale and OAuth operations. Neither business API RPC appeared. Earlier checks found a single pending salon, four memberships, three active staff, one settings row and no schedules or service assignments. Pending businesses cannot use operational routes. No status was changed.

PostgREST does not establish migration versions, complete function bodies, original constraints, indexes, grants or full backfill. A separate live null-count request did not run. Treat schema observations as evidence of structures only. No production migration was executed.

### Historical restore references

These paths are relative to supabase/migrations/supabase. Keep them outside the top-level pending migration set. Never replay them over the connected project. The two 005 names are historical labels with an explicit order below.

| Order | File | Evidence |
| --- | --- | --- |
| 1 | migrations/001_create_businesses.sql | Reconstructed from columns, types and defaults. Original checks and ownership need catalog confirmation |
| 2 | migrations/002_create_business_members.sql | Existing file, table observed |
| 3 | migrations/003_create_business_customers.sql | Reconstructed from columns and FKs. Confirm original unique key and delete actions |
| 4 | 004_add_business_ids.sql | Reconstructed nullable references, observed |
| 5 | 005_create_legacy_business.sql | Scratch restore template requiring explicit restore settings. Actual original seed and identities unknown |
| 6 | migrations/005_backfill_business_ids.sql | Scratch single-business template based on bookings and recorded sales. Historical customer mapping needs verification |
| 7 | migrations/006_tenant_indexes.sql | Existing file, application unverified |

Server/database contains the legacy baseline. The test fixture adds mock Supabase roles, auth.users, auth.uid(), calendar tables and event column. Use a verified schema dump for actual disaster recovery.

### Pending production sequence

1. In an authorized SQL console, run Server/database/tenant-preflight.sql in read-only mode. Review the migrations catalog if available and compare actual DDL, overloads, grants, event triggers and RLS. Verify no_double_booking, staff_user_id_key, admin_notification_preferences_pkey, the staff_services key, the users signup trigger, Google state hash type and event ID column. Verify active is an allowed status. Inspect rls_auto_enable and any other definer bodies locally for trusted ownership, qualified identifiers and safe search paths. Do not export secrets.
2. Stop on unresolved tenant references, duplicate keys, mismatched receipts, missing actor memberships or missing customer links. Resolve from verified business records with a separately approved plan. Never assign rows by global role. Confirm the pending business owner and activation decision separately. Reconcile manually applied migration versions before any CLI push.
3. Take a restorable backup. Rehearse the following three files from supabase/migrations on a staging clone. The scripts take table locks, change constraints and replace view and RPC signatures. Check view dependencies, table grants for service_role and schema cache refresh. Keep the legacy API offline during the cutover.
   1. 202612180001_business_api.sql validates prerequisites, restricts business grants, removes the draft signup function and locks the active owner/admin membership during profile changes.
   2. 202612180002_tenant_security.sql requires complete tenant IDs and the existing exclusion constraint. It adds tenant keys, policies, indexes, business_profiles, staff RPCs and OAuth safeguards. It assumes the repository signup trigger contract. Compare any custom trigger logic before applying.
   3. 202612180003_tenant_finance.sql replaces both admin views and three legacy finance, POS and inventory functions. Existing unattended callers need the new parameters.
4. After staging passes, use an approved production maintenance window and the same order. Each file commits independently. On failure leave traffic paused and restore the tested backup or complete a reviewed forward fix. Never run old unfiltered code against shared data.
5. Deploy backend and frontend together. Confirm the production Vercel origin is allowed in Express, VITE_API_URL points to Render, callback URLs match and PostgREST resolves the tenant_sale_items relationship. Restart any in-flight OAuth flows. Repeat two-tenant smoke tests before opening traffic. Keep public registration disabled.

## Endpoint inventory

Team requests send X-Business-Id. The server verifies the Supabase token, membership, role and active business before entering a request-local scope. The URL ID controls business profile routes. Customer requests use X-Business-Slug resolved to an active business. A slug grants no team permissions. All customer booking reads and changes also use the verified customer ID. Public availability takes staffId, serviceId and date. An empty assignment list means all services and missing shifts use salon hours. Missing settings yield no slots.

| Method | Path | Access |
| --- | --- | --- |
| GET | `/` | Global, no tenant data |
| GET, POST | `/api/admin/appointments` | Active owner or admin |
| PATCH | `/api/admin/appointments/:id` | Active owner or admin |
| GET | `/api/admin/audit-logs` | Active owner or admin |
| GET, POST | `/api/admin/customers` | Active owner or admin |
| GET | `/api/admin/dashboard` | Active owner or admin |
| GET, POST | `/api/admin/expenses` | Active owner or admin |
| GET | `/api/admin/finance/summary` | Active owner or admin |
| GET, POST | `/api/admin/inventory` | Active owner or admin |
| POST | `/api/admin/inventory/:id/adjustments` | Active owner or admin |
| GET | `/api/admin/inventory/:id/movements` | Active owner or admin |
| GET, PUT | `/api/admin/notification-preferences` | Active owner or admin |
| POST | `/api/admin/pos/sales` | Active owner or admin |
| GET | `/api/admin/pos/sales/:id` | Active owner or admin |
| GET | `/api/admin/reports/appointments` | Active owner or admin |
| GET, POST | `/api/admin/services` | Active owner or admin |
| PATCH, DELETE | `/api/admin/services/:id` | Active owner or admin |
| GET, PATCH | `/api/admin/settings` | Active owner or admin |
| POST | `/api/admin/staff` | Active owner or admin |
| PATCH | `/api/admin/staff/:id` | Active owner or admin |
| GET, PUT | `/api/admin/staff/:id/services` | Active owner or admin |
| GET | `/api/admin/team` | Active owner or admin |
| GET | `/api/admin/team/schedule` | Active owner or admin |
| GET | `/api/admin/transactions` | Active owner or admin |
| POST | `/api/auth/check-email` | Global, no tenant data |
| GET | `/api/barbers` | Active slug and authenticated customer |
| GET, PATCH | `/api/businesses/:businessId` | Active member for reads, owner or admin for writes |
| GET | `/api/businesses/customer-links` | Authenticated user’s own links |
| GET | `/api/businesses/me` | Authenticated user’s own links |
| POST | `/api/businesses/register` | Verified account. Optional setupKey for onboarding retries |
| PUT | `/api/admin/onboarding` | Active owner of the matching setup. Weekly hours, solo profile and plan preference |
| GET, PATCH | `/api/admin/booking-website` | Active owner or admin |
| POST | `/api/admin/booking-website/upload` | Active owner or admin. Signed tenant media upload |
| GET | `/api/public/businesses/:slug/website` | Published booking website and hours |
| POST | `/api/customer/appointments` | Active slug and authenticated customer |
| PATCH | `/api/customer/appointments/:id/cancel` | Active slug and authenticated customer |
| GET | `/api/customer/availability` | Active slug and authenticated customer |
| GET | `/api/customer/dashboard` | Active slug and authenticated customer |
| GET | `/api/google/callback` | Consumed nonce bound to customer and active business |
| POST | `/api/google/connect` | Active slug and authenticated customer |
| DELETE | `/api/google/disconnect` | Active slug and authenticated customer |
| GET | `/api/google/status` | Authenticated customer connection |
| GET | `/api/health` | Global, no tenant data |
| GET | `/api/public/businesses/:slug` | Active slug, public projection |
| GET | `/api/public/businesses/:slug/availability` | Active slug, public projection |
| GET | `/api/public/businesses/:slug/services` | Active slug, public projection |
| GET | `/api/public/businesses/:slug/staff` | Active slug, public projection |
| GET | `/api/services` | Active slug and authenticated customer |
| PATCH | `/api/staff/appointments/:id` | Active member and matching active staff row |
| GET, POST | `/api/staff/breaks` | Active member and matching active staff row |
| DELETE | `/api/staff/breaks/:id` | Active member and matching active staff row |
| GET | `/api/staff/clients` | Active member and matching active staff row |
| GET | `/api/staff/dashboard` | Active member and matching active staff row |
| GET, PATCH | `/api/staff/profile` | Active member and matching active staff row |
| GET | `/api/staff/schedule` | Active member and matching active staff row |

## Remaining global operations and security limits

- Auth token checks, auth invitations, identity email uniqueness and the staff user's own name/phone update are global. The email availability route discloses account existence and should be reviewed for enumeration risk. No business authorization trusts users.role. The profile view limits name lookups to customer or team links.
- Membership and customer-link selection enumerate only the caller's links. Public catalogue requests resolve one active slug. No business directory is provided.
- Google connections and revocation are customer-wide. OAuth state binds the chosen business in its hashed nonce. Callback reads, event ID writes and disconnection cleanup filter by tenant. Event mutations check private metadata or the legacy appointment ID description. Disconnect affects the shared authorization. Test reconnect and legacy events with a staging Google account.
- service_role bypasses RLS. Operational tables deny browser access, with restrictive policies as defense in depth. Express validates membership on each request. Ordinary reads and writes are separate statements from authorization, so revocation cannot recall an already authorized in-flight request. Server credentials must remain private. Review all non-application RPCs and column grants on the real project.
- Customer linking precedes insertion. A failed booking can leave a customer link. Auth invites precede staff provisioning and a failed RPC can leave an invitation requiring reconciliation. Existing accounts cannot be reinvited through this flow. Audit writes are best effort.
- Finance and directory views carry business_id and use security-invoker privileges. The backend must always filter them. No unfiltered operational table reads or writes were identified in the reviewed Express routes after these changes.

## Verification and file map

From Server run npm ci, npm test, npx tsc --noEmit and npm run build. From Client run npm ci, npx tsc --noEmit -p tsconfig.app.json and npm run build. Run tests on Node 24 or a compatible release. The tests use mocked HTTP dependencies and in-memory PostgreSQL. They do not exercise a deployed PostgREST schema cache, live OAuth, or a browser. Confirm business switching, permission expiry, invite acceptance, receipt detail and service assignment changes in staging.

| Files | Responsibility |
| --- | --- |
| Server/src/index.ts, middleware/requireBusiness.ts, requireAdmin.ts, requireStaff.ts | Scope, role checks, operations, callbacks, staff invitation and shared availability |
| Server/src/routes/businesses.ts, adminBusiness.ts, adminReports.ts, services/business.ts, utils/auditLog.ts | Membership, booking links, finance, reporting, assignments, slot rules and scoped audit |
| Client/src/components/BusinessContext.tsx, CustomerBusiness.tsx, AdminRoute.tsx, StaffRoute.tsx, BarberRoute.tsx | Workspace selection and guards |
| Client/src/lib/api.ts, business.ts, pages/TeamLogin.tsx, ResetPassword.tsx, Dashboard.tsx, Business/BookingPage.tsx, router.tsx | Request context, login, account routing, calendar API, link handoff and registration closure |
| Server/package.json, package-lock.json, tsconfig.build.json | Reproducible tests and backend production build |
| Server/business.test.ts, operational.test.ts, tenant-sql.test.cjs | Input, slot, API, concurrency, authorization and PostgreSQL tests |
| Server/BUSINESS_API.md, database/tenant-preflight.sql and SQL files above | Release procedure, read-only checks, reconstruction and pending DDL |
