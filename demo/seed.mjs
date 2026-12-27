import { readFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'

export const salons = [
  ['Bookify Studio','bookify-studio','Studio','Westlands',['Amani','Ben','Chloe','Dina','Eli']],
  ['Urban Cuts','urban-cuts','Urban','Kilimani',['Farah','Gabe','Hana','Imani','Joel']]
]
export const accounts = []
export async function seed(db) {
  const query = (sql,...args) => db.query(sql,args)
  const run = path => db.query(readFileSync(new URL('../'+path+'.sql',import.meta.url),'utf8'))
  await db.query(`
    create role anon; create role authenticated; create role service_role bypassrls;
    grant anon,authenticated,service_role to authenticator;
    create schema storage; create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
    create schema auth;
    create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb);
    create function auth.uid() returns uuid language sql stable as $$
      select (nullif(current_setting('request.jwt.claims',true),'')::json->>'sub')::uuid $$;
    grant usage on schema auth to authenticated,service_role;
    alter default privileges in schema public grant all on tables to service_role;
    create table google_oauth_states(state_hash text primary key,user_id uuid,expires_at timestamptz);
    create table google_calendar_connections(id uuid default gen_random_uuid(),user_id uuid unique,refresh_token text,google_email text);
  `)
  for (const f of ['schema','002_improvements','003_barber_workspace','004_admin_business','booking-integrity'])
    await run('Server/database/'+f)
  await db.query('grant select on public.users to authenticated; alter table appointments add column if not exists google_calendar_event_id text')
  const root='supabase/migrations/'
  for(const f of ['001_create_businesses','002_create_business_members','003_create_business_customers'])
    await run(root+'supabase/migrations/'+f)
  await run(root+'supabase/004_add_business_ids')
  // Remove the single-salon placeholder in this new local cluster before seeding both settings.
  await db.query('delete from salon_settings where business_id is null')
  await run(root+'supabase/migrations/006_tenant_indexes')
  for(const f of ['202612180001_business_api','202612180002_tenant_security','202612180003_tenant_finance','202612190001_start_business','202612250001_booking_website','202612260001_onboarding','202612260002_studio_gallery','202612260003_staff_portal'])
    await run(root+f)
  for(const [i,[name,slug,tag,area,names]] of salons.entries()){
    const b=randomUUID()
    await query("insert into businesses(business_id,business_name,slug,business_type,status,address,county) values($1,$2,$3,'salon','active',$4,'Nairobi')",b,name,slug,area)
    const open=i?'10:00':'09:00'
    await query("insert into salon_settings(business_id,salon_name,location,opening_time) values($1,$2,$3,$4)",b,name,area,open)
    const ids=names.map(()=>randomUUID())
    for(const [j,first] of names.entries()){
      const role=['owner','barber','stylist','client','guest'][j]
      const email=role+'@'+slug+'.test'
      const user_metadata={full_name:first+' '+tag}
      accounts.push({id:ids[j],email,user_metadata,role:'authenticated',aud:'authenticated',created_at:new Date().toISOString(),email_confirmed_at:new Date().toISOString()})
      await query('insert into auth.users values($1,$2,$3)',ids[j],email,user_metadata)
      if(j<3)await query('insert into business_members(business_id,user_id,role) values($1,$2,$3)',b,ids[j],j?'staff':'owner')
      else await query('insert into business_customers(business_id,customer_id) values($1,$2)',b,ids[j])
    }
    const services=['Fade','Braids','Trim'].map(s=>[randomUUID(),tag+' '+s])
    for(const [j,[id,label]] of services.entries())
      await query('insert into services(business_id,service_id,service_name,price,duration_minutes) values($1,$2,$3,$4,$5)',b,id,label,500+250*j+100*i,30+j*15)
    for(let j=0;j<2;j++){
      const staff=randomUUID()
      await query('insert into staff(business_id,staff_id,user_id,staff_type) values($1,$2,$3,$4)',b,staff,ids[1+j],j?'stylist':'barber')
      await query("insert into staff_schedules(business_id,staff_id,days_of_week,start_time,end_time) select $1,$2,d,$3,'18:00' from generate_series(0,6) d",b,staff,open)
      await query('insert into staff_services(business_id,staff_id,service_id) select business_id,$2,service_id from services where business_id=$1',b,staff)
      await query(`insert into appointments(business_id,staff_id,customer_id,service_id,appointment_date,start_time,end_time,total_amount)
        values($1,$2,$3,$4,current_date+1,'12:00','13:00',$5)`,b,staff,ids[3+j],services[j][0],500+250*j+100*i)
      const product=randomUUID()
      await query(`insert into appointments(business_id,staff_id,customer_id,service_id,appointment_date,start_time,end_time,total_amount)
        select $1,$2,$3,$4,current_date,time '16:00',time '16:30',$5 where localtime < time '15:55'`,
        b,staff,ids[3+j],services[0][0],500+100*i)
      await query('insert into inventory_products(business_id,product_id,name,purchase_price,selling_price,stock) values($1,$2,$3,100,$4,20)',b,product,tag+(j?' Oil':' Wax'),300+100*i+50*j)
      await query("select record_pos_sale($1,gen_random_uuid(),$2,null,'cash',$3,$4)",b,ids[3+j],ids[0],JSON.stringify([{kind:'product',id:product,quantity:1}]))
    }
  }
}
