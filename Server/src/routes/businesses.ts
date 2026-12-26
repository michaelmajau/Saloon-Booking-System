import {validOption} from "../services/website.js";
import { Router, type ErrorRequestHandler, type Response } from "express";
import { supabaseAdmin as db } from "../config/supabaseAdmin.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { requireBusiness, requireBusinessRole, uuid } from "../middleware/requireBusiness.js";
import { businessInput, slotsFor, validSlug } from "../services/business.js";
import { schedule, weekdays } from "../services/weeklyHours.js";
import { randomUUID } from "node:crypto";

const router = Router();
const profile = "business_id,business_name,slug,business_type,email,phone,county,address,logo_url,currency,timezone,status";
const member = [requireAuth, requireBusiness];
function writeError(res: Response, code: string) {
  if (code === "23505") return res.status(409).json({ error: "Business already exists" });
  if (code === "23514") return res.status(400).json({ error: "Invalid business details" });
  return res.status(503).json({ error: "Business update unavailable" });
}

router.post("/businesses/register", requireAuth, async (req, res) => {
  const user = res.locals.user;
  if (!user.email || !user.email_confirmed_at)
    return res.status(403).json({ error: "Confirm your email before creating a business." });
  const name = req.body?.businessName;
  if (typeof name !== "string" || !name.trim() || name.trim().length > 120)
    return res.status(400).json({ error: "Enter a business name of up to 120 characters." });
  const key = req.body?.setupKey;
  if (key !== undefined && !uuid(key)) return res.sendStatus(400);
  const { data, error } = await db.rpc(key ? "resume_business" : "start_business", {
    ...(key ? {p_key:key} : {}),
    p_user: user.id, p_name: name.trim(), p_email: user.email,
  });
  if (error) return writeError(res, error.code);
  return res.status(201).json({ business_id: data });
});

router.get("/businesses/me", requireAuth, async (_req, res) => {
  const { data } = await db.from("business_members")
    .select("business_id,role,status,businesses!inner(business_name,slug,status,logo_url)")
    .eq("user_id", res.locals.user.id).eq("status", "active").eq("businesses.status","active").throwOnError();
  if (!data.length) return res.json({ memberships: [] });
  const { data: team } = await db.from("staff").select("business_id,staff_type")
    .eq("user_id", res.locals.user.id).eq("is_active",true)
    .in("business_id",data.map(m => m.business_id)).throwOnError();
  res.json({ memberships: data.map(m => ({ ...m,
    staff_type: team.find(s => s.business_id === m.business_id)?.staff_type ?? null })) });
});

router.get("/businesses/customer-links", requireAuth, async (_req, res) => {
  const { data } = await db.from("business_customers")
    .select("businesses!inner(slug,business_name,status)").eq("customer_id",res.locals.user.id)
    .eq("businesses.status","active").throwOnError();
  res.json({ businesses: data.map(row => row.businesses) });
});

router.get("/businesses/:businessId", ...member, async (_req, res) => {
  const { data } = await db.from("businesses").select(profile)
    .eq("business_id", res.locals.business.id).eq("status", "active").maybeSingle().throwOnError();
  if (!data) return res.sendStatus(404);
  res.json({ business: data, role: res.locals.business.role });
});

router.patch("/businesses/:businessId", ...member, requireBusinessRole("owner","admin"),
  async (req, res) => {
    const fields = businessInput(req.body, false);
    if (!fields) return res.status(400).json({ error: "Invalid business fields" });
    const { data, error } = await db.rpc("update_business_profile", {
      p_user: res.locals.user.id, p_business: res.locals.business.id, p_fields: fields,
    });
    if (error) return writeError(res, error.code);
    if (!data) return res.sendStatus(403);
    res.json({ business: data });
  });



router.put("/admin/onboarding", ...member, requireBusinessRole("owner"), async (req,res) => {
  const {hours,plan,annual,categories,operation,solo,setupKey} = req.body ?? {};
  const id = res.locals.business.id;
  const {data:studio} = await db.from("businesses").select("setup_key").eq("business_id",id).single().throwOnError();
  if (!uuid(setupKey) || studio.setup_key !== setupKey) return res.sendStatus(403);
  if (!["Starter","Professional","Business"].includes(plan) || typeof annual!=="boolean" ||
      !Array.isArray(categories) || !categories.every(c=>typeof c==="string" && c.length<=50) ||
      typeof operation!=="string" || typeof solo!=="boolean" || !hours || Object.keys(hours).length!==7)
    return res.sendStatus(400);
  const times=schedule(hours);
  if(!times)return res.status(400).json({error:"Check the weekly opening hours."});
  await db.from("salon_settings").update(times).eq("business_id",id).select("setting_id").single().throwOnError();
  if(solo){
    const owner={business_id:id,user_id:res.locals.user.id};
    const {data}=await db.from("staff").select("staff_id").match(owner).maybeSingle().throwOnError();
    if(!data)await db.from("staff").insert({...owner,staff_type:categories.includes("Barbershop")?"barber":"stylist",is_active:true}).throwOnError();
  }
  await db.from("businesses").update({setup_preferences:{plan,annual,categories,operation,solo}})
    .eq("business_id",id).throwOnError();
  res.json({saved:true});
});

const website = "/admin/booking-website";
const editors = [...member, requireBusinessRole("owner","admin")];
const bucket = () => db.storage.from("booking-media");
const websiteFields = "business_name,slug,logo_url,county,address,booking_website";

const photos=()=>db.storage.from("studio-gallery");
type Item={id:string;object:string;title:string;description:string;alt:string;published:boolean};
function parseGallery(value:unknown,id:string):Item[]|null{
  if(!Array.isArray(value) || value.length>24)return null;
  const items:Item[]=[];
  for(const row of value){
    const {id:key,object,title,description,alt,published}=row ?? {};
    if(!uuid(key) || typeof object!=="string" || !object.startsWith(id+"/") ||
      !/^[a-f0-9-]{36}\.(jpg|png|webp)$/.test(object.slice(id.length+1)) ||
      typeof title!=="string" || !title.trim() || title.length>100 ||
      typeof description!=="string" || description.length>400 ||
      typeof alt!=="string" || !alt.trim() || alt.length>180 || typeof published!=="boolean" ||
      items.some(i=>i.id===key || i.object===object))return null;
    items.push({id:key,object,title,description,alt,published});
  }
  return items;
}

async function projectWebsite(record:Record<string,unknown>,id:string,editor=false){
  const {gallery=[],...site}=record;
  const items=(parseGallery(gallery,id) ?? []).filter(i=>editor || i.published);
  const slides=await Promise.all(items.map(async item=>{
    const {data}=await photos().createSignedUrl(item.object,3600);
    const {id,title,description,alt}=item;
    return {...(editor?item:{id,title,description,alt}),src:data?.signedUrl ?? ""};
  }));
  if(!editor){
    for(const key of Object.keys(site)){
      if(key.startsWith("disabled-") || (key.startsWith("service-") && record["disabled-"+key.slice(8)]==="yes"))delete site[key];
    }
    if(site.type!=="video")delete site.video;
  }
  return {site,slides};
}

export async function onlineServices<T extends {service_id:string}>(id:string,rows:T[]){
  if(!rows.length)return rows;
  const {data}=await db.from("businesses").select("booking_website").eq("business_id",id).single().throwOnError();
  return rows.filter(s=>data.booking_website?.["disabled-"+s.service_id]!=="yes");
}

router.get(website, ...editors, async (_req,res) => {
  const {data} = await db.from("businesses").select(websiteFields)
    .eq("business_id",res.locals.business.id).single().throwOnError();
  const {site,slides}=await projectWebsite(data.booking_website,res.locals.business.id,true);
  res.json({...data,booking_website:{...site,county:data.county ?? "",address:data.address ?? ""},gallery:slides});
});

router.post(website + "/upload", ...editors, async (req,res) => {
  const ext = req.body?.ext;
  if (!["jpg","png","webp","mp4","webm"].includes(ext)) return res.sendStatus(400);
  const path = res.locals.business.id + "/" + randomUUID() + "." + ext;
  const gallery=req.body?.gallery===true;
  if(gallery && !["jpg","png","webp"].includes(ext))return res.sendStatus(400);
  const {data,error} = await (gallery?photos():bucket()).createSignedUploadUrl(path);
  if (error) return res.status(503).json({error:"Media storage is unavailable."});
  res.json({object:path,token:data.token,publicUrl:gallery?"":bucket().getPublicUrl(path).data.publicUrl});
});

router.patch(website, ...editors, async (req,res) => {
  const id = res.locals.business.id;
  const {business_name,logo_url,booking_website:site} = req.body ?? {};
  const fields = businessInput({business_name},false);
  if (!fields || !site || typeof site !== "object" || Array.isArray(site)) return res.sendStatus(400);
  const {data:current} = await db.from("businesses").select(websiteFields)
    .eq("business_id",id).single().throwOnError();
  const previous=parseGallery(current.booking_website?.gallery ?? [],id) ?? [];
  const gallery=parseGallery(req.body.gallery ?? previous,id);
  if(!gallery)return res.status(400).json({error:"Check photo titles, alternative text and business ownership."});
  const prefix = bucket().getPublicUrl(id + "/").data.publicUrl;
  const media = (url:unknown, video=false) => typeof url === "string" && (!url ||
    (url.startsWith(prefix) && (video ? /^[a-f0-9-]{36}\.(mp4|webm)$/ : /^[a-f0-9-]{36}\.(jpg|png|webp)$/).test(url.slice(prefix.length))));
  if (logo_url !== current.logo_url && !media(logo_url)) return res.sendStatus(400);
  for(const key of ["county","address"]){
    if(!Object.hasOwn(site,key))continue;
    const value=site[key];
    if(typeof value!=="string" || value.length>(key==="county"?80:250))return res.status(400).json({error:"Check your location."});
    fields[key]=value.trim();
    delete site[key];
  }
  for (const [key,value] of Object.entries(site)) {
    if (typeof value !== "string" || value.length > 2000) return res.sendStatus(400);
    if (/^disabled-[a-f0-9-]{36}$/.test(key) && value==="yes")continue;
    if (key === "description" || /^service-[a-f0-9-]{36}$/.test(key)) continue;
    if (key === "type" && ["video","photo"].includes(value)) continue;
    if ((key === "photo" || key === "video" || /^staff-[a-f0-9-]{36}$/.test(key)) && media(value,key==="video")) continue;
    if(validOption(key,value,site))continue;
    return res.status(400).json({error:"Check the website setting for "+key+"."});
  }
  const {data} = await db.from("businesses").update({...fields,logo_url:logo_url || null,booking_website:{...site,gallery}})
    .eq("business_id",id).eq("status","active").select(websiteFields).single().throwOnError();
  // Remove only objects previously published by this business and no longer referenced.
  const urls = (record:typeof data):unknown[] => [record.logo_url,...Object.values(record.booking_website ?? {})];
  const obsolete = urls(current).filter((url):url is string => typeof url==="string" && url.startsWith(prefix)
    && (media(url) || media(url,true)) && !urls(data).includes(url));
  if(obsolete.length){
    const {error}=await bucket().remove(obsolete.map(url=>id+"/"+url.slice(prefix.length)));
    if(error)console.error("Booking media cleanup failed",error.message);
  }
  const removed=previous.filter(item=>!gallery.some(g=>g.object===item.object));
  if(removed.length){
    const {error}=await photos().remove(removed.map(item=>item.object));
    if(error)console.error("Gallery cleanup failed",error.message);
  }
  const projected=await projectWebsite(data.booking_website,id,true);
  res.json({...data,booking_website:{...projected.site,county:data.county ?? "",address:data.address ?? ""},gallery:projected.slides});
});

const booking = "/public/businesses/:slug";
router.use(booking, async (req, res, next) => {
  if (!validSlug(req.params.slug)) return res.sendStatus(404);
  const { data } = await db.from("businesses")
    .select("business_id,business_name,slug,business_type,county,address,logo_url,currency,timezone")
    .eq("slug", req.params.slug).eq("status", "active").maybeSingle().throwOnError();
  if (!data) return res.sendStatus(404);
  const { business_id, ...info } = data;
  res.locals.booking = { id: business_id, info };
  next();
});

router.get(booking, (_req, res) => res.json({ business: res.locals.booking.info }));
router.get(booking + "/website", async (_req,res) => {
  const id = res.locals.booking.id;
  const [profile,hours] = await Promise.all([
    db.from("businesses").select("booking_website").eq("business_id",id).single().throwOnError(),
    db.from("salon_settings").select("opening_time,closing_time,location,weekly_hours").eq("business_id",id).maybeSingle().throwOnError(),
  ]);
  const {site,slides}=await projectWebsite(profile.data.booking_website,id);
  res.json({...hours.data,site,phone:site.phone,email:site.email,...(slides.length?{gallery:slides}:{})});
});
router.get(booking + "/services", async (_req, res) => {
  const { data } = await db.from("services").select("service_id,service_name,price,duration_minutes")
    .eq("business_id", res.locals.booking.id).order("service_name").throwOnError();
  res.json({services:await onlineServices(res.locals.booking.id,data)});
});

export async function professionals(id: string, staffId?: string) {
  const query = db.from("staff").select("staff_id,user_id,staff_type,specialty")
    .eq("business_id", id).eq("is_active", true);
  if (staffId) query.eq("staff_id", staffId);
  const { data } = await query.throwOnError();
  if (!data.length) return [];
  const { data: members } = await db.from("business_members").select("user_id")
    .eq("business_id", id).eq("status","active").in("user_id",data.map(s => s.user_id)).throwOnError();
  const active = new Set(members.map(m => m.user_id));
  return data.filter(s => active.has(s.user_id));
}

router.get(booking + "/staff", async (_req, res) => {
  const team = await professionals(res.locals.booking.id);
  if (!team.length) return res.json({ staff: [] });
  const { data } = await db.from("business_profiles").select("user_id,full_name").eq("business_id",res.locals.booking.id)
    .in("user_id", team.map(s => s.user_id)).throwOnError();
  const names = new Map(data.map(u => [u.user_id, u.full_name]));
  const {data:links} = await db.from("staff_services").select("staff_id,service_id")
    .eq("business_id",res.locals.booking.id).throwOnError();
  res.json({ staff: team.map(({user_id, ...s}) => ({ ...s, full_name: names.get(user_id) ?? "Professional",
    services:links.filter(l => l.staff_id === s.staff_id).map(l => l.service_id) })) });
});

router.get(booking + "/availability", async (req, res) => {
  const { staffId, serviceId, date } = req.query;
  if (!uuid(staffId) || !uuid(serviceId) || typeof date !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date)) ||
      new Date(date).toISOString().slice(0,10) !== date)
    return res.status(400).json({ error: "Expected staffId, serviceId and YYYY-MM-DD date" });
  const { slots, service } = await availableSlots(res.locals.booking.id,staffId,serviceId,date);
  if (!service) return res.sendStatus(404);
  res.json({ slots });
});

export async function availableSlots(business_id: string, staffId: string, serviceId: string, date: string) {
  const unavailable = { slots: [] as string[], service: null };
  const staff = { business_id, staff_id: staffId };
  const [team, service] = await Promise.all([
    professionals(business_id, staffId),
    db.from("services").select("duration_minutes,price").match({ business_id, service_id: serviceId }).maybeSingle().throwOnError(),
  ]);
  if (!team.length || !service.data || !(await onlineServices(business_id,[{service_id:serviceId}])).length) return unavailable;
  const [links, settings, shifts, breaks, bookings] = await Promise.all([
    db.from("staff_services").select("service_id").match(staff).throwOnError(),
    db.from("salon_settings").select("opening_time,closing_time,weekly_hours").eq("business_id",business_id).maybeSingle().throwOnError(),
    db.from("staff_schedules").select("days_of_week,start_time,end_time").match(staff).throwOnError(),
    db.from("staff_breaks").select("start_time,end_time").match(staff).eq("break_date",date).throwOnError(),
    db.from("appointments").select("start_time,end_time").match(staff).eq("appointment_date",date)
      .in("status",["pending","confirmed","checked_in","completed"]).throwOnError(),
  ]);
  if (!settings.data || (links.data.length && !links.data.some(l => l.service_id === serviceId)))
    return unavailable;
  const day = settings.data.weekly_hours?.[weekdays[new Date(date).getUTCDay()]!];
  if (day && !day.open) return {service:service.data,slots:[]};
  return { service: service.data, slots: slotsFor(date, service.data.duration_minutes, day?.start ?? settings.data.opening_time,
    day?.end ?? settings.data.closing_time, shifts.data, [...breaks.data,...bookings.data]) };
}

const unavailable: ErrorRequestHandler = (_error, _req, res, _next) => {
  res.status(503).json({ error: "Business service unavailable" });
};
router.use(unavailable);
export default router;
