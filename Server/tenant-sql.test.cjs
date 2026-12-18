// Disposable PostgreSQL only. No environment database URLs or production clients.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { resolve } = require("node:path");
const { PGlite } = require("@electric-sql/pglite");
const { btree_gist } = require("@electric-sql/pglite/contrib/btree_gist");

test("tenant migrations on a disposable PostgreSQL database", async t => {
  const db = new PGlite({ extensions: { btree_gist } });
  t.after(() => db.close());
  const id = n => "00000000-0000-4000-8000-" + String(n).padStart(12,"0");
  const [a,b,owner,other,worker,customer,product,service,staff] = Array.from({length:9},(_,i)=>id(i+1));
  const run = async file => {
    const sql = readFileSync(resolve(__dirname,file),"utf8");
    try { await db.exec(sql); } catch(e) { throw Error(file+" "+e.message+" "+(e.position ?? "")); }
  };
  await db.exec(`
    create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth;
    create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb);
    create function auth.uid() returns uuid language sql as $$select '${owner}'::uuid$$;
    create table public.google_oauth_states(state_hash text primary key,user_id uuid,expires_at timestamptz);
    create table public.google_calendar_connections(user_id uuid);
    alter default privileges in schema public grant all on tables to service_role;
  `);
  for (const file of ["schema","002_improvements","003_barber_workspace","004_admin_business","booking-integrity"])
    await run("database/"+file+".sql");
  const root = "../supabase/migrations/";
  const history = root+"supabase/";
  for (const file of ["001_create_businesses","002_create_business_members","003_create_business_customers"])
    await run(history+"migrations/"+file+".sql");
  await run(history+"004_add_business_ids.sql");
  await db.exec(`
    alter table public.appointments add column if not exists google_calendar_event_id text;
    insert into auth.users(id) values('${owner}'),('${other}'),('${customer}'),('${worker}');
    set restore.business_id='${a}'; set restore.owner_id='${owner}';
    set restore.name='A'; set restore.slug='a';
  `);
  await run(history+"005_create_legacy_business.sql");
  await run(history+"migrations/005_backfill_business_ids.sql");
  await run(history+"migrations/006_tenant_indexes.sql");
  await run("database/tenant-preflight.sql");
  for (const file of ["202612180001_business_api","202612180002_tenant_security","202612180003_tenant_finance"])
    await run(root+file+".sql");
  await db.exec(`
    set role service_role;
    update public.businesses set status='active' where business_id='${a}';
    insert into public.businesses(business_id,business_name,slug,business_type,status)
      values('${b}','B','b','salon','active');
    insert into public.business_members(business_id,user_id,role) values
      ('${b}','${other}','owner'),('${a}','${worker}','staff');
    insert into public.staff(business_id,staff_id,user_id) values('${a}','${staff}','${worker}');
    insert into public.services(business_id,service_id,service_name,duration_minutes,price)
      values('${b}','${service}','B service',30,50);
    insert into public.business_customers(business_id,customer_id) values('${b}','${customer}');
    insert into public.inventory_products(business_id,product_id,name,purchase_price,selling_price,stock)
      values('${b}','${product}','B product',10,20,5);
  `);
  const scalar = async sql => Object.values((await db.query(sql)).rows[0])[0];
  const deny = (name,sql,code) => t.test(name,()=>assert.rejects(db.query(sql),{code}));
  await deny("cross-business staff assignment",`insert into staff_services(business_id,staff_id,service_id)
    values('${a}','${staff}','${service}')`,"23503");
  await deny("cross-business appointment",`insert into appointments(business_id,staff_id,service_id,customer_id,appointment_date,start_time,end_time)
    values('${a}','${staff}','${service}','${customer}',current_date+2,'10:00','10:30')`,"23503");
  await deny("unauthorized inventory actor",`select adjust_inventory('${b}','${product}',2,'test','${owner}')`,"42501");
  await deny("assignment RPC refuses foreign service",`select set_staff_services('${a}','${owner}','${staff}',array['${service}'::uuid])`,"P0001");
  await t.test("same-business assignment and booking work, overlapping booking remains forbidden",async()=>{
    const local=id(10);
    await db.exec(`
      insert into services(business_id,service_id,service_name,duration_minutes,price)
        values('${a}','${local}','A service',30,50);
      select set_staff_services('${a}','${owner}','${staff}',array['${local}'::uuid]);
      insert into business_customers(business_id,customer_id) values('${a}','${worker}');
    `);
    const booking = time => db.query(`insert into appointments(business_id,staff_id,service_id,customer_id,appointment_date,start_time,end_time)
      values('${a}','${staff}','${local}','${worker}',current_date+2,'${time}','10:30')`);
    await booking("10:00");
    await assert.rejects(booking("10:15"),{code:"23P01"});
  });
  await deny("foreign product",`select adjust_inventory('${a}','${product}',2,'test','${owner}')`,"P0001");
  await deny("foreign POS item",`select record_pos_sale('${a}',gen_random_uuid(),null,null,'cash','${owner}',
    '[{"kind":"product","id":"${product}","quantity":1}]')`,"P0001");
  await t.test("finance and directory reflect only the matching tenant",async()=>{
    await db.query(`select adjust_inventory('${b}','${product}',2,'test','${other}')`);
    await db.query(`select record_pos_sale('${b}',gen_random_uuid(),'${customer}',null,'cash','${other}',
      '[{"kind":"product","id":"${product}","quantity":1}]')`);
    assert.equal(Number(await scalar(`select count(*) from admin_customer_directory where business_id='${a}' and customer_id='${customer}'`)),0);
    assert.equal(Number(await scalar(`select lifetime_value from admin_customer_directory where business_id='${b}'`)),20);
    assert.equal(Number(await scalar(`select gross_revenue from admin_finance_summary('${a}','${owner}',current_date-1,current_date+1)`)),0);
    assert.equal(Number(await scalar(`select gross_revenue from admin_finance_summary('${b}','${other}',current_date-1,current_date+1)`)),20);
    assert.equal(Number(await scalar(`select count(*) from admin_finance_summary('${b}','${owner}',current_date-1,current_date+1)`)),0);
    assert.equal(Number(await scalar(`select stock from inventory_products where product_id='${product}'`)),6);
  });
  await t.test("staff and suspended owners cannot update business profiles",async()=>{
    const patch = actor => scalar(`select update_business_profile('${actor}','${a}','{"business_name":"X"}')`);
    assert.equal(await patch(worker),null);
    assert.equal((await patch(owner)).business_name,"X");
    await db.query(`update business_members set status='suspended' where user_id='${owner}'`);
    assert.equal(await patch(owner),null);
  });
  await t.test("a shared user has separate preferences and independent staff IDs",async()=>{
    const staffB=await scalar(`select provision_business_staff('${b}','${other}','${worker}','stylist',null)`);
    assert.notEqual(staffB,staff);
    await db.exec(`insert into admin_notification_preferences(business_id,user_id,preferences)
      values ('${a}','${worker}','{"alerts":true}'),('${b}','${worker}','{"alerts":false}')`);
    assert.equal(await scalar(`select preferences->>'alerts' from admin_notification_preferences
      where business_id='${a}' and user_id='${worker}'`),"true");
    assert.equal(Number(await scalar(`select count(*) from business_profiles where business_id='${a}' and user_id='${customer}'`)),0);
  });
  await db.exec("reset role; set role authenticated");
  await deny("role escalation",`update public.users set role='admin' where user_id='${owner}'`,"42501");
  await deny("direct membership changes","update business_members set role='owner'","42501");
  await deny("direct RPC invocation",`select adjust_inventory('${b}','${product}',2,'test','${other}')`,"42501");
  await deny("direct directory access","select * from admin_customer_directory","42501");
});
