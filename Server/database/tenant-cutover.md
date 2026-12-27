# BookifyKE production cutover

**NO-GO until every gate below has evidence.** This is a procedure for a later approved window. Keep registration closed and business statuses unchanged. Use the existing project. Record operator, independent reviewer, UTC deadlines, release SHA, migration checksums, previous Render and Vercel deployment IDs and recovery owner in the change ticket. Keep secrets and catalog exports out of tickets and Git.

## Catalog and rehearsal gates

- [ ] Confirm the configured project matches production in both hosting dashboards. Run tenant-preflight.sql and cutover-catalog.sql in the trusted SQL Editor. Select individual reports if needed. Preserve restricted before/after evidence. Require all 69 counts zero, the intended business already active for launch and verified active memberships. A membership alone cannot satisfy the active-business filter.
- [ ] Require PostgreSQL 15+ for invoker views. Compare all business_id UUIDs, existing unique keys, exclusion definition and validated constraints. Verify unique google_calendar_connections(user_id) for upserts. Check for conflicting functions, policies, triggers, views and indexes including same-name indexes with different definitions. Check migration history against file hashes separately. Never apply the nested historical scripts to production.
- [ ] 001 requires the existing businesses columns and membership keys. Confirm no callers or dependencies need register_business. Verify the profile RPC grants and active owner/admin check.
- [ ] 002 requires the three legacy key names, working exclusion constraint, both Google tables and the existing enabled AFTER INSERT trigger on auth.users. It replaces the function in place. Compare the full old body and definer ownership, insert rights and other trigger effects. Confirm users.email nullable, no incompatible checks and unique email permitting multiple NULLs. Test actual Auth email signup in isolation. Test two phone accounts and blank versus NULL emails before any future phone launch. The trigger ignores role metadata and does not copy phone. Verify any later phone sync against unique phone collisions and verified Auth identities.
- [ ] Inspect grants, column ACLs, inherited rights, RLS, policies, definer functions and view dependencies. Confirm authenticated users can read their own profile and update only full_name and phone. Deny anonymous profile access and all browser operational access. Restrictive policies require an applicable permissive policy for profile access. Confirm service_role schema usage, RLS bypass, underlying table rights for invoker views/RPCs, OAuth DELETE, staff_services DELETE and all required writes. The disposable fixture grants broad defaults.
- [ ] 003 drops legacy finance functions, then directory and ledger. Stop on extra dependent objects. Check new invoker views and removal of old overloads. Require only server execution of the seven application RPCs. Inspect other exposed functions including rls_auto_enable. Compare argument names with Server/src and tenant-sql.test.cjs.
- [ ] Rehearse on an isolated restore with matching extensions, roles, Auth and PostgREST, blocked outbound traffic, no production OAuth, SMS, mail, webhooks or scheduled jobs. Run the exact files below, measure locks and duration, repeat catalog checks and exercise two synthetic tenants. Test a failed intermediate deployment and time recovery. The in-memory test uses reconstructed schema and simulated Auth. It cannot prove live ACLs or API schema cache behavior.

## Backup and recovery drill

- [ ] Verify the project's available managed restore points, retention, same-project restore method, downtime, support access and acceptable recovery point and time. Obtain a tested recovery path before scheduling. Branching is unnecessary. A logical dump alone does not include Storage objects, platform configuration, passwords for external integrations or cluster role definitions.
- [ ] Use a trusted workstation with matching PostgreSQL tools. Work in a new access-restricted encrypted directory outside the checkout and synced folders. Configure libpq service profiles in a protected file. Use the dashboard direct or session endpoint, sslmode=verify-full and the trusted CA for production. Use interactive password prompts or a protected passfile. Never put passwords in command lines. Configure bookify_drill for an isolated local target only.
- [ ] Rehearse in advance and repeat the backup after the final write freeze. Run each command separately and stop on any error or unexplained warning.

```powershell
pg_dump --dbname=service=bookify_source --format=custom --file=before.dump
pg_restore --list before.dump --file=before.list
Get-FileHash -Algorithm SHA256 before.dump
```

- [ ] Preserve owners, ACLs and all readable schemas. Inspect the inventory for public, auth, trigger definitions, data, sequences, policies and migration history where present. Stop on missing required objects. Inventory custom roles, memberships and database settings separately. Securely escrow an encrypted second copy and independently verify the hash. Include separate backups of Storage files and platform settings where needed.
- [ ] Pre-create matching roles and extension prerequisites in an empty disposable database. Independently verify the drill connection host, database and identity before restore. Never run this command on production.

```powershell
psql -X -d service=bookify_drill -c "select current_database(),current_user,inet_server_addr(),inet_server_port()"
pg_restore --exit-on-error --single-transaction --dbname=service=bookify_drill before.dump
```

- [ ] Managed schemas can conflict with preinstalled Supabase objects or require unavailable privileges. Resolve these on the isolated target with the [Supabase restore procedure](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore). Never ignore errors or strip grants to make a drill pass. Verify counts, schema, Auth linkage, RLS, ACLs, triggers, 69 checks and application behavior. Record recovery duration and approved retention and deletion dates. See [pg_dump](https://www.postgresql.org/docs/current/app-pgdump.html).

## Coordinated maintenance window

1. Pin reviewed artifacts and suspend automatic promotions. Confirm Render secrets, CLIENT_URL, callback URLs and CORS. Check Vercel VITE_API_URL, VITE_SUPABASE_URL and publishable key. Keep privileged keys server-only. Check old clients and cached bundles cannot bypass maintenance.
2. Serve a maintenance page on Vercel. Block direct Render traffic, drain workers, jobs and callbacks, and independently freeze direct Supabase browser writes and Auth signups. Verify the freeze externally. Abort if any writer remains. Complete the final backup, checks and lock review.
3. Only after explicit cutover approval, use one trusted direct session with stop-on-error and bounded lock and statement timeouts based on rehearsal. Apply only these files from supabase/migrations in order. Each commits independently. Log each successful commit and checksum. Stop on first error.
   1. 202612180001_business_api.sql
   2. 202612180002_tenant_security.sql
   3. 202612180003_tenant_finance.sql
4. Confirm PostgREST cache refresh. Compare service OpenAPI inputs for all seven RPCs. Use limit=0 reads for business_members and business_customers embedding businesses!inner, and pos_sales embedding pos_sale_items!tenant_sale_items(*). The legacy sale FK remains, so unqualified embedding can become ambiguous. Require no missing or ambiguous relationships. See [PostgREST embedding](https://docs.postgrest.org/en/stable/references/api/resource_embedding.html).
5. Deploy Render behind maintenance, verify health, auth, tenant selection, booking availability, staff, inventory, receipts, finance and OAuth routing. Promote matching Vercel build behind maintenance. Verify actual browser origin, login, own profile, read-only tenant isolation and denied access using approved accounts. Repeat both SQL reports. Keep write tests on the isolated restore. Restart interrupted OAuth flows after reopening.
6. Require reviewer signoff before restoring normal traffic and jobs. Keep registration disabled. Monitor authorization failures, PostgREST errors, locks, booking conflicts and financial discrepancies. Stop traffic on isolation failures or unexpected writes.

## Rollback

Before the first commit, abort the session and verify the previous schema and releases. After any commit, keep traffic and writers frozen. Record the last committed file and preserve logs. Do not blindly rerun SQL or revert only the apps. Use a reviewed forward repair or the rehearsed same-project recovery point with explicit recovery approval. Reconcile any later writes before restoring to avoid silent loss. Restore matching Render and Vercel versions only when safe for the recovered tenant data. Repeat catalog, cache and isolation verification before reopening. Never expose unscoped legacy code to shared tenant data.
