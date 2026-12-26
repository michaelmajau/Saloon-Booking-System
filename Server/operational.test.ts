import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
process.env.SUPABASE_URL="http://127.0.0.1:1";
process.env.SUPABASE_SECRET_KEY="test";
const { inBusiness, businessId } = await import("./src/middleware/requireBusiness.js");

test("asynchronous business scopes never bleed into another request",async()=>{
  assert.throws(businessId);
  const ids = ["a","b"].map(c=>c.repeat(8)+"-1111-4111-8111-111111111111");
  await Promise.all(ids.map(id => inBusiness(id,async()=>{
    await new Promise(resolve => setTimeout(resolve,5));
    assert.equal(businessId(),id);
  })));
  assert.throws(businessId);
});

test("Express tenant boundaries with mocked Auth and PostgREST",async t=>{
  process.env.NODE_ENV="test";
  const request=globalThis.fetch;
  const a="aaaaaaaa-1111-4111-8111-111111111111";
  const b="bbbbbbbb-1111-4111-8111-111111111111";
  const user="cccccccc-1111-4111-8111-111111111111";
  const calls: {url:URL; body:any; method:string}[]=[];
  let role="owner";
  let suspended=false;
  t.mock.method(globalThis,"fetch",async(input:string,options:RequestInit={})=>{
    const url=new URL(input);
    const body=options.body ? JSON.parse(String(options.body)):null;
    calls.push({url,body,method:options.method ?? "GET"});
    const q=url.searchParams;
    if (url.pathname==="/auth/v1/user") return Response.json({id:user,role:"admin"});
    const table=url.pathname.split("/").pop();
    if(table==="business_members") {
      const permitted=q.get("business_id")==="eq."+a && q.get("user_id")==="eq."+user &&
        q.get("businesses.status")==="eq.active" && !(suspended && q.get("status")==="eq.active");
      return Response.json(permitted ? [{role}] : []);
    }
    if(table==="businesses" && q.get("select")==="booking_website")
      return Response.json({booking_website:{phone:"0712345678"}});
    if(table==="businesses" && q.get("select")==="logo_url") return Response.json({logo_url:null});
    if(table==="salon_settings") return Response.json([{opening_time:"09:00"}]);
    if(table==="businesses") return Response.json([{business_id:a,slug:"a",business_name:"A"}]);
    if(table==="services" && !q.has("service_id")) return Response.json([{service_name:q.get("business_id")==="eq."+a?"A":"B"}]);
    if(table==="adjust_inventory" || table==="set_staff_services")
      return Response.json({code:"P0001",message:"missing"},{status:400});
    if(table==="admin_finance_summary") return Response.json({gross_revenue:body.p_business===a?1:900});
    if(table==="staff" || table==="services" || table==="appointments" || table==="business_customers" ||
       table==="admin_customer_directory") return Response.json([]);
    throw Error("Unexpected query "+url.pathname);
  });
  const {app}=await import("./src/index.js");
  const server=app.listen(0,"127.0.0.1");
  t.after(()=>{server.close()});
  await once(server,"listening");
  const addr=server.address();
  assert.ok(addr && typeof addr==="object");
  const send=(path:string,method="GET",body?:unknown,id=a)=>request("http://127.0.0.1:"+addr.port+"/api"+path,{
    method,headers:{Authorization:"Bearer example","Content-Type":"application/json","X-Business-Id":id,"X-Business-Slug":"a"},
    ...(body ? {body:JSON.stringify(body)} : {}),
  });
  await t.test("invalid OAuth state cannot trigger appointment synchronization",async()=>{
    const response=await request("http://127.0.0.1:"+addr.port+"/api/google/callback?state=bad&code=x",{redirect:"manual"});
    assert.equal(response.status,302);
    assert.match(response.headers.get("location") ?? "",/invalid_state/);
    assert.equal(calls.length,0);
  });
  await t.test("registration requires a confirmed email",async()=>{
    assert.equal((await send("/businesses/register","POST",{})).status,403);
    assert.equal(calls.length,1);
  });
  await t.test("business A cannot select B or list B services",async()=>{
    assert.equal((await send("/admin/services","GET",undefined,b)).status,403);
    assert.deepEqual((await (await send("/admin/services")).json()).services,[{service_name:"A"}]);
  });
  await t.test("staff and suspended members denied even with global admin metadata",async()=>{
    role="staff";
    assert.equal((await send("/admin/inventory/"+b+"/adjustments","POST",{quantity:1,reason:"test"})).status,403);
    role="owner"; suspended=true;
    assert.equal((await send("/admin/customers")).status,403);
    suspended=false;
  });
  await t.test("foreign record changes and deletions stop before writing",async()=>{
    const start=calls.length;
    assert.equal((await send("/admin/services/"+b,"PATCH",{price:20})).status,404);
    assert.equal((await send("/admin/services/"+b,"DELETE")).status,404);
    assert.equal((await send("/admin/appointments/"+b,"PATCH",{status:"completed"})).status,404);
    assert.equal((await send("/customer/appointments/"+b+"/cancel","PATCH")).status,404);
    for(const {url,method} of calls.slice(start)){
      assert.equal(method,"GET");
      if(url.pathname.startsWith("/rest/v1/")&&!url.pathname.endsWith("/businesses"))
        assert.equal(url.searchParams.get("business_id"),"eq."+a);
    }
  });
  await t.test("cross-tenant appointments fail before insert",async()=>{
    const details={staffId:b,customerId:b,serviceId:b,appointmentDate:"2099-01-01",startTime:"10:00",endTime:"10:30"};
    assert.equal((await send("/admin/appointments","POST",details)).status,400);
    assert.equal((await send("/customer/appointments","POST",details)).status,409);
    assert.ok(!calls.some(c=>c.method==="POST" && c.url.pathname.endsWith("/appointments")));
  });
  await t.test("verified business and actor override supplied IDs on mutations",async()=>{
    for(const [path,method,body] of [
      ["/admin/inventory/"+b+"/adjustments","POST",{quantity:1,reason:"test"}],
      ["/admin/staff/"+b+"/services","PUT",{serviceIds:[b]}],
    ] as const) {
      assert.equal((await send(path,method,{...body,business_id:b,p_actor:b})).status,409);
      assert.equal(calls.at(-1)?.body.p_business,a);
      assert.equal(calls.at(-1)?.body.p_actor,user);
    }
  });
  await t.test("directory and finance summary scoped to A",async()=>{
    assert.equal((await send("/admin/customers")).status,200);
    assert.equal(calls.at(-1)?.url.searchParams.get("business_id"),"eq."+a);
    const response=await send("/admin/finance/summary?from=2026-01-01&to=2026-01-31");
    assert.equal(response.status,200);
    assert.equal(calls.at(-1)?.body.p_business,a);
    assert.equal(calls.at(-1)?.body.p_actor,user);
    assert.ok(!(await response.text()).includes("900"));
  });
  await t.test("public metadata projection excludes private columns",async()=>{
    const response=await send("/public/businesses/a");
    assert.deepEqual(await response.json(),{business:{slug:"a",business_name:"A"}});
    assert.doesNotMatch(calls.at(-1)!.url.searchParams.get("select")!,/\*|email|phone|user_id|status|created_at/);
  });
  await t.test("website uses public contact fields and scopes both reads to the slug",async()=>{
    const response=await send("/public/businesses/a/website","GET",undefined,b);
    assert.deepEqual(await response.json(),{site:{phone:"0712345678"},phone:"0712345678",opening_time:"09:00"});
    for(const call of calls.slice(-2)){
      assert.equal(call.url.searchParams.get("business_id"),"eq."+a);
      assert.doesNotMatch(call.url.searchParams.get("select")!,/email|phone/);
    }
  });
  await t.test("website editors cannot publish another tenant's upload",async()=>{
    const path="/admin/booking-website";
    const photo="http://127.0.0.1:1/storage/v1/object/public/booking-media/"+b+"/"+user+".jpg";
    const body={business_name:"Studio",logo_url:"",booking_website:{photo}};
    assert.equal((await send(path,"PATCH",body)).status,400);
    assert.equal((await send(path,"PATCH",body,b)).status,403);
    role="staff";
    assert.equal((await send(path+"/upload","POST",{ext:"jpg"})).status,403);
    role="owner";
  });
});
