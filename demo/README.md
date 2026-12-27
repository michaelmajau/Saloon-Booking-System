# BookifyKE two-salon demo

Windows x64, Node 24, npm and Google Chrome. Use a trusted local machine. Never publish this fixture or enter real personal information. The frontend, Express, and a test-only Supabase-compatible adapter share http://127.0.0.1:5199. PostgreSQL 17 listens on loopback port 55439 with randomized passwords. The runner ignores project URLs, Google keys and Vite env files. No Docker, production credentials, registration or external database is needed.

## Start and reset

From the repository root, install dependencies once on a fresh checkout. Skip installation if already present. Stop the demo before reinstalling.

```powershell
npm.cmd --prefix Server ci
npm.cmd --prefix Client ci
npm.cmd --prefix demo ci --ignore-scripts
npm.cmd --prefix demo start
```

Wait for “Demo ready”. Use the exact 127.0.0.1 address. In a second PowerShell terminal at the repository root run

```powershell
npm.cmd --prefix demo test
```

The tests open headless Chrome, replace screenshots and add real local appointments two and three days ahead. A temporary service is created and removed for each salon. Start from a fresh seed before testing if you have edited the data. Ctrl+C in the startup terminal stops the demo. Each start initializes a separate cluster under ignored demo/node_modules/cluster-* and leaves earlier clusters unused. Stop before running npm ci, which replaces that directory. If the terminal was forcibly closed, verify the local cluster's postmaster.pid and use its bundled pg_ctl to stop only that cluster. Close old tabs and use a fresh browser profile after a restart because sessions expire. Demo sessions last four hours and have no token refresh.

## Fictional logins

All passwords are **DemoOnly!42**. Use [Team login](http://127.0.0.1:5199/team/login) for the first three rows. Customers should start from [Bookify Studio](http://127.0.0.1:5199/book/bookify-studio) or [Urban Cuts](http://127.0.0.1:5199/book/urban-cuts) and click **Book an appointment** before signing in.

| Choose | Bookify Studio | Urban Cuts |
|---|---|---|
| Admin (owner) | owner@bookify-studio.test | owner@urban-cuts.test |
| Barber | barber@bookify-studio.test | barber@urban-cuts.test |
| Stylist | stylist@bookify-studio.test | stylist@urban-cuts.test |
| Customer | client@bookify-studio.test | client@urban-cuts.test |
| Second customer | guest@bookify-studio.test | guest@urban-cuts.test |

## Evidence and manual checklist

All eleven scenarios passed in the tested local configuration. Repeat each check in both directions. Run the automated checks on an unedited seed before making manual changes.

| # | Manual check and expected result | Automated evidence |
|---|---|---|
| 1 | Sign in as each owner with Admin selected. Both reach /admin/dashboard. | Chrome |
| 2 | Check the sidebar and settings. Amani Studio sees Bookify Studio in Westlands. Farah Urban sees Urban Cuts in Kilimani. | Chrome + Express |
| 3 | Services lists Fade, Braids and Trim with Studio or Urban prefixes. Prices are 500/750/1000 versus 600/850/1100 KES. Create a trial service and check the other account. | Chrome lists + Express create/read/delete |
| 4 | Sign in as each staff member. Check tomorrow's diary. Ben and Gabe serve Dina and Imani respectively. Chloe and Hana serve Eli and Joel. Check /admin/services is unavailable to staff. | Chrome workspaces + Express per-staff appointments and denials |
| 5 | Visit both public links. Select a service, professional and tomorrow. Each lists three services, two professionals and a first slot of 09:00 or 10:00 Nairobi time. Noon is reserved. | Chrome |
| 6 | As client, book Fade with the barber three days ahead. Check confirmation and the relevant owner's appointments report. Verify no matching record in the other salon. | Chrome submit + Express report and ID checks |
| 7 | Check inventory, customers and today's finance. Each has Oil and Wax with 19 remaining per product, two customers and two paid POS receipts. Gross is KES 650 versus 850. | Chrome inventory and customers + Express finance, transactions, reports and itemized receipts |
| 8 | In the local browser Network panel compare the two business IDs. Repeat an admin request with the other ID and expect 403. Invalid IDs return 400. A conflicting query parameter or slug cannot override authorized scope. | Express, both directions |
| 9 | Run node demo/api.mjs from the repository root. Foreign receipts, service changes, deletions and appointment changes return 404. Foreign booking inputs return 409. The other salon's services remain unchanged. | Express, both directions |
| 10 | Sign out, press Back and sign in as the other owner in the same tab. The old directory stays hidden. Session storage clears businessId and bookingSlug at sign-out. | Chrome, including expected 401 responses when revisiting protected routes |
| 11 | Run node demo/api.mjs. Owner and customer sessions query /rest/v1 directly. Each can read one profile. Operational reads, role escalation, service deletion and finance RPC calls return 403. | Local adapter with real PostgreSQL SET LOCAL ROLE authenticated, ACLs and RLS |

## Scope and limitations

- [verify.mjs](verify.mjs) drives the existing React pages in Chrome and blocks off-origin browser traffic. [api.mjs](api.mjs) exercises Express and direct REST requests. The scripts use the loopback origin exclusively.
- [seed.mjs](seed.mjs) builds a fresh database from the repository schema, tenant baseline and three tenant migrations. Accounts and Google tables are local fixtures. No production dump is used. The original server suite separately uses mocked HTTP and PGlite.
- Password verification, sessions and the supported PostgREST query subset are simulated locally. Windows Application Control blocked the native PostgREST executable. The adapter uses parameterized SQL and PostgreSQL enforces the roles, joins, grants, RLS, triggers and business constraints. Exact Supabase Auth and PostgREST behavior, production ACLs, OAuth, invitation emails, SMS, simultaneous account changes across tabs and untested attack variants remain unverified.
- The original interfaces are unchanged visually. The backend now compares minute-precision availability with the submitted time at the same precision. The browser clears saved business and booking context on sign-out.
- [Screenshots](screenshots) include both dashboards, services, public schedules, customer pages, booking confirmations and staff workspaces.

