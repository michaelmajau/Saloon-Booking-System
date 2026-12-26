import assert from 'node:assert/strict'
import {salons} from './seed.mjs'
const origin='http://127.0.0.1:5199'
const day=n=>new Date(Date.now()+10800000+n*86400000).toISOString().slice(0,10)
async function call(path,token,business,method='GET',data,status=200,extra={}){
  const r=await fetch(origin+path,{method,redirect:'error',headers:{'Content-Type':'application/json',
    ...(token?{Authorization:'Bearer '+token}:{}),...(business?{'X-Business-Id':business}:{}),...extra},
    body:JSON.stringify(data)})
  const response=await r.text()
  assert.equal(r.status,status,method+' '+path+' returned '+r.status+' expected '+status)
  return status>=400||!response?null:JSON.parse(response)
}
async function login(slug,role){
  return (await call('/auth/v1/token?grant_type=password',null,null,'POST',{email:role+'@'+slug+'.test',password:'DemoOnly!42'})).access_token
}
const tenants=[]
for(const [i,[name,slug,tag,,names]] of salons.entries()){
  const owner=await login(slug,'owner')
  const {memberships}=await call('/api/businesses/me',owner)
  assert.equal(memberships.length,1)
  const id=memberships[0].business_id
  const admin=(url,...args)=>call('/api/admin/'+url,owner,id,...args)
  assert.equal((await admin('settings')).settings.salon_name,name)
  const services=(await admin('services')).services
  assert(services.length===3&&services.every(s=>s.service_name.startsWith(tag)))
  const {staff}=await call('/api/public/businesses/'+slug+'/staff')
  assert(staff.length===2&&staff.every(s=>s.full_name.endsWith(tag)))
  const {products}=await admin('inventory')
  assert(products.length===2&&products.every(p=>p.name.startsWith(tag)&&p.stock===19))
  const {customers}=await admin('customers')
  assert(customers.length===2&&customers.every(c=>c.full_name.endsWith(tag)))
  const dates='?from='+day(0)+'&to='+day(0)
  const sales=(await admin('transactions'+dates)).transactions.filter(t=>t.source==='pos')
  assert(sales.length===2&&sales.every(s=>s.business_id===id))
  const sale=sales[0].reference
  const receipt=(await admin('pos/sales/'+sale)).sale
  assert(receipt.pos_sale_items[0].item_name.startsWith(tag))
  const gross=Number((await admin('finance/summary'+dates)).summary.gross_revenue)
  assert.equal(gross,i?850:650)
  const bookings=(await admin('appointments?date='+day(1))).appointments
  const report=await admin('reports/appointments?from='+day(1)+'&to='+day(3))
  assert.equal(report.salon.salon_name,name)
  assert(report.appointments.length>=2&&report.appointments.every(x=>
    x.staff_name.endsWith(tag)&&x.customer_name.endsWith(tag)&&x.service_name.startsWith(tag)))
  if(process.argv.includes('--after-browser')){
    assert(report.appointments.some(x=>x.appointment_date===day(3)&&x.service_name===tag+' Fade'&&
      x.customer_name===names[3]+' '+tag&&x.staff_name===names[1]+' '+tag))
    console.log('PASS browser booking in scoped report',slug)
  }
  assert(bookings.length===2&&bookings.every(b=>customers.some(c=>c.customer_id===b.customer_id)&&staff.some(s=>s.staff_id===b.staff_id)))
  tenants.push({slug,tag,owner,id,admin,services,staff,sale,bookings,names})
  console.log('PASS settings, team, services, directory, inventory, POS receipt, finance, appointments',slug,gross)
}
for(const [i,a] of tenants.entries()){
  const b=tenants[1-i]
  await call('/api/admin/dashboard',a.owner,b.id,'GET',undefined,403)
  await call('/api/businesses/'+b.id,a.owner,a.id,'GET',undefined,403)
  await call('/api/admin/services',a.owner,'bad-id','GET',undefined,400)
  const injected=await call('/api/admin/services?business_id='+b.id,a.owner,a.id,'GET',undefined,200,{'X-Business-Slug':b.slug})
  assert.deepEqual(injected.services,a.services)
  await a.admin('pos/sales/'+b.sale,'GET',undefined,404)
  const resource='services/'+b.services[0].service_id
  await a.admin(resource,'PATCH',{price:1},404)
  await a.admin(resource,'DELETE',undefined,404)
  assert.deepEqual((await b.admin('services')).services,b.services)
  const {service}=await a.admin('services','POST',{business_id:b.id,serviceName:a.tag+' Trial',price:777,durationMinutes:20},201)
  assert((await a.admin('services')).services.some(x=>x.service_id===service.service_id))
  assert.deepEqual((await b.admin('services')).services,b.services)
  await a.admin('services/'+service.service_id,'DELETE')
  console.log('PASS IDs, headers, URLs, create, foreign read/update/delete',a.slug)
  for(const [j,role] of ['barber','stylist'].entries()){
    const token=await login(a.slug,role)
    const path='/api/staff/dashboard?date='+day(1)
    const {appointments}=await call(path,token,a.id)
    assert.equal(appointments.length,1)
    assert.equal(appointments[0].customer.full_name,a.names[3+j]+' '+a.tag)
    await call(path,token,b.id,'GET',undefined,403)
    await call('/api/admin/services',token,a.id,'GET',undefined,403)
    await call('/api/staff/appointments/'+b.bookings[0].appointment_id,token,a.id,'PATCH',{paymentStatus:'paid'},404)
  }
  console.log('PASS both staff schedules and denials',a.slug)
  const client=await login(a.slug,'client')
  const foreign=await call('/api/customer/dashboard',client,null,'GET',undefined,200,{'X-Business-Slug':b.slug})
  assert.equal(foreign.appointments.length,0)
  const h={'X-Business-Slug':a.slug}
  const path='/api/customer/appointments'
  const booking={staffId:a.staff[0].staff_id,serviceId:a.services[0].service_id,appointmentDate:day(2),startTime:'14:00',business_id:b.id}
  await call(path,client,b.id,'POST',{...booking,staffId:b.staff[0].staff_id},409,h)
  await call(path,client,b.id,'POST',{...booking,serviceId:b.services[0].service_id},409,h)
  const slots=await call('/api/public/businesses/'+a.slug+'/availability?'+new URLSearchParams({date:day(2),serviceId:booking.serviceId,staffId:booking.staffId}))
  booking.startTime=slots.slots[0]
  assert(booking.startTime)
  const {appointment}=await call(path,client,b.id,'POST',booking,201,h)
  for(const tenant of [a,b]){
    const rows=(await tenant.admin('appointments?date='+day(2))).appointments
    assert.equal(rows.some(x=>x.appointment_id===appointment.appointment_id),tenant===a)
  }
  await call('/api/admin/dashboard',client,a.id,'GET',undefined,403)
  await call('/api/customer/appointments/'+b.bookings[0].appointment_id+'/cancel',client,null,'PATCH',{},404,h)
  console.log('PASS real customer booking and foreign staff/service denial',a.slug)
  for(const token of [client,a.owner]){
    const profile=await call('/rest/v1/users?select=user_id,email',token)
    assert.equal(profile.length,1)
    assert(profile[0].email.endsWith('@'+a.slug+'.test'))
    for(const table of ['business_members','appointments','inventory_products','pos_sales','admin_customer_directory','services'])
      await call('/rest/v1/'+table+'?business_id=eq.'+b.id,token,null,'GET',undefined,403)
    await call('/rest/v1/users?user_id=eq.'+profile[0].user_id,token,null,'PATCH',{role:'admin'},403)
    await call('/rest/v1/services?business_id=eq.'+b.id,token,null,'DELETE',undefined,403)
    await call('/rest/v1/rpc/admin_finance_summary',token,null,'POST',{p_business:b.id,p_actor:profile[0].user_id,p_from:day(0),p_to:day(0)},403)
  }
  console.log('PASS direct authenticated PostgreSQL permissions and profile RLS',a.slug)
}

