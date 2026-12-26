import test from "node:test";
import { deployedWebsite, teamInviteUrl } from "./src/services/teamInvite.js";
import assert from "node:assert/strict";
import express from "express";
import { once } from "node:events";
import { businessInput, slotsFor } from "./src/services/business.js";

test("team invites use trusted destinations even with stale local configuration",()=>{
  const local="http://localhost:5173";
  const expected=deployedWebsite+"/auth/set-password";
  assert.equal(teamInviteUrl(deployedWebsite,local,false),expected);
  assert.equal(teamInviteUrl(undefined,local,true),expected);
  assert.equal(teamInviteUrl("https://untrusted.invalid","",true),expected);
  assert.equal(teamInviteUrl(local,local,false),local+"/auth/set-password");
});
import { validOption } from "./src/services/website.js";

test("website branding accepts only supported weights and bounded typography",()=>{
  const site={font:"Great Vibes"};
  assert.ok(validOption("weight","400",site));
  for(const [key,value] of Object.entries({font:"inherit; color:red",size:"65",spacing:"-1",weight:"700",caps:"initial",display:"none"}))
    assert.equal(validOption(key,value,site),false);
});

test("public contacts reject unsafe links, malformed addresses and invalid numbers",()=>{
  for(const [key,value] of Object.entries({phone:"------",email:"bad@",whatsapp:"++1234567",
    instagram:"https://instagram.com.fake.test/name",maps:"https://google.com/redirect",website:"javascript:alert(1)",youtube:"https://youtube.com@bad.test/name"}))
    assert.equal(validOption(key,value,{}),false);
  assert.ok(validOption("maps","https://maps.app.goo.gl/example",{}));
  assert.ok(validOption("whatsapp","0712345678",{}));
  assert.ok(validOption("whatsapp","+44 7700 900123",{}));
});

test("profile allowlist", () => {
  const profile = { business_name:"Urban Cuts", business_type:"barbershop", slug:"urban-cuts" };
  assert.deepEqual(businessInput(profile,true), profile);
  for (const key of ["role","status","business_id","owner","user_id","__proto__"])
    assert.equal(businessInput({...profile,[key]:"admin"},false),null);
  assert.equal(businessInput({slug:"../other"},false),null);
});

test("Nairobi time, shifts, breaks and back-to-back bookings", () => {
  const shift = {days_of_week:1,start_time:"09:00",end_time:"12:00"};
  const busy = [{start_time:"10:00",end_time:"10:30"},{start_time:"11:00",end_time:"11:30"}];
  const now = new Date("2026-12-21T06:05:00Z");
  assert.deepEqual(slotsFor("2026-12-21",30,"08:00","18:00",[shift],busy,now),["09:30","10:30","11:30"]);
  assert.deepEqual(slotsFor("2026-12-22",30,"08:00","18:00",[shift],[],now),[]);
  assert.deepEqual(slotsFor("2026-12-21",60,"08:00","18:00",[shift],busy,now),[]);
});

test("membership checks scope by verified identity, business and both statuses", async t => {
  process.env.SUPABASE_URL = "http://127.0.0.1:1";
  process.env.SUPABASE_SECRET_KEY = "test";
  const id = "11111111-1111-4111-8111-111111111111";
  const request = globalThis.fetch;
  const calls: URL[] = [];
  t.mock.method(globalThis,"fetch",async (input: string) => {
    const url = new URL(input);
    calls.push(url);
    if (url.pathname === "/auth/v1/user") return Response.json({id});
    if (url.pathname === "/rest/v1/business_members")
      return Response.json(url.searchParams.get("business_id") === "eq."+id ? [{role:"staff"}] : []);
    throw Error("Unexpected database access");
  });
  const {default: router} = await import("./src/routes/businesses.js");
  const server = express().use(express.json()).use(router).listen(0,"127.0.0.1");
  t.after(() => { server.close(); });
  await once(server,"listening");
  const addr = server.address();
  assert.ok(addr && typeof addr === "object");
  const base = "http://127.0.0.1:"+addr.port+"/businesses/";
  const headers = { Authorization:"Bearer mock" };
  assert.equal((await request(base+id)).status,401);
  assert.equal((await request(base+"2"+id.slice(1),{headers})).status,403);
  assert.equal((await request(base+id,{headers,method:"PATCH"})).status,403);
  const query = calls.at(-1)!.searchParams;
  assert.equal(query.get("status"),"eq.active");
  assert.equal(query.get("businesses.status"),"eq.active");
  assert.equal(query.get("user_id"),"eq."+id);
  assert.equal(query.get("business_id"),"eq."+id);
});

test("public availability rejects foreign staff and never reads their bookings", async t => {
  process.env.SUPABASE_URL = "http://127.0.0.1:1";
  process.env.SUPABASE_SECRET_KEY = "test";
  const id = "11111111-1111-4111-8111-111111111111";
  const foreign = "22222222-2222-4222-8222-222222222222";
  const request = globalThis.fetch;
  const calls: URL[] = [];
  t.mock.method(globalThis,"fetch",async (input: string) => {
    const url = new URL(input);
    calls.push(url);
    if (url.pathname === "/rest/v1/businesses")
      return Response.json([{business_id:id,slug:"urban-cuts"}]);
    if (url.pathname === "/rest/v1/staff") return Response.json([]);
    if (url.pathname === "/rest/v1/services") return Response.json([{duration_minutes:30}]);
    throw Error("Unexpected database access");
  });
  const {default: router} = await import("./src/routes/businesses.js");
  const server = express().use(router).listen(0,"127.0.0.1");
  t.after(() => { server.close(); });
  await once(server,"listening");
  const addr = server.address();
  assert.ok(addr && typeof addr === "object");
  const base = "http://127.0.0.1:"+addr.port+"/public/businesses/urban-cuts";
  const response = await request(base+"/availability?date=2030-01-01&staffId="+foreign+"&serviceId="+id);
  assert.equal(response.status,404);
  assert.equal(calls.length,3);
  assert.equal(calls[0]!.searchParams.get("status"),"eq.active");
  assert.equal(calls[0]!.searchParams.get("slug"),"eq.urban-cuts");
  for (const url of calls.slice(1)) assert.equal(url.searchParams.get("business_id"),"eq."+id);
});
