-- Supplement tenant-preflight.sql. Run each SELECT separately if the editor
-- displays only the final result. Keep catalog output in a restricted workspace.
begin transaction read only;

select current_setting('server_version_num')::int >= 150000 as supports_invoker_views,
       current_user, to_regclass('public.business_profiles') as existing_profile_view;

-- Effective rights include inherited and PUBLIC privileges.
with roles as (select oid,rolname,rolbypassrls from pg_roles
  where rolname in ('anon','authenticated','service_role'))
select c.relname, c.reloptions, c.relrowsecurity, r.rolname,r.rolbypassrls,
  has_table_privilege(r.oid,c.oid,'SELECT') as can_read,
  has_table_privilege(r.oid,c.oid,'INSERT') as can_insert,
  has_table_privilege(r.oid,c.oid,'UPDATE') as can_update,
  has_table_privilege(r.oid,c.oid,'DELETE') as can_delete,
  has_table_privilege(r.oid,c.oid,'TRUNCATE') as can_truncate
from pg_class c cross join roles r
where c.relnamespace='public'::regnamespace and c.relkind in ('r','p','v','m')
order by 1,4;

-- Explicit column ACLs, including PUBLIC. Also inspect effective user profile rights.
select c.relname,a.attname,a.attacl from pg_attribute a join pg_class c on c.oid=a.attrelid
where c.relnamespace='public'::regnamespace and a.attacl is not null and not a.attisdropped;
select attname,format_type(atttypid,atttypmod),attnotnull,
  has_column_privilege('authenticated',attrelid,attnum,'SELECT') as profile_read,
  has_column_privilege('authenticated',attrelid,attnum,'UPDATE') as profile_update,
  has_column_privilege('anon',attrelid,attnum,'SELECT') as anonymous_read
from pg_attribute where attrelid='public.users'::regclass and attnum>0 and not attisdropped;

-- Edges include dependencies from other schemas. Ignore the view's own rewrite rule.
select distinct d.refobjid::regclass as source,r.ev_class::regclass as dependent_view
from pg_depend d join pg_rewrite r on d.classid='pg_rewrite'::regclass and r.oid=d.objid
join pg_class c on d.refclassid='pg_class'::regclass and c.oid=d.refobjid
where c.relnamespace='public'::regnamespace and r.ev_class<>c.oid order by 1,2;

select tgrelid::regclass,tgname,tgenabled,tgfoid::regprocedure,pg_get_triggerdef(oid)
from pg_trigger where not tgisinternal and (tgrelid='auth.users'::regclass
 or tgrelid in (select oid from pg_class where relnamespace='public'::regnamespace));
select p.oid::regprocedure,pg_get_userbyid(p.proowner),p.proargnames,p.prosecdef,
  pg_get_function_result(p.oid),p.proconfig,p.proacl,
  has_function_privilege('anon',p.oid,'EXECUTE') as anon_exec,
  has_function_privilege('authenticated',p.oid,'EXECUTE') as auth_exec,
  has_function_privilege('service_role',p.oid,'EXECUTE') as server_exec
from pg_proc p join pg_namespace n on n.oid=p.pronamespace
where n.nspname in ('public','bookify_private') and p.prokind='f'
  and not exists (select from pg_depend d where d.classid='pg_proc'::regclass
    and d.objid=p.oid and d.deptype='e') order by 1;
select pg_get_functiondef(to_regprocedure('public.handle_new_user()'));
select status,count(*) from public.businesses where lower(business_name)='bookify studio' group by status;
rollback;
