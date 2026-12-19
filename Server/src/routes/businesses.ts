import { Router, type ErrorRequestHandler, type Response } from "express";
import { supabaseAdmin as db } from "../config/supabaseAdmin.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { requireBusiness, requireBusinessRole, uuid } from "../middleware/requireBusiness.js";
import { businessInput, slotsFor, validSlug } from "../services/business.js";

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
  const { data, error } = await db.rpc("start_business", {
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
router.get(booking + "/services", async (_req, res) => {
  const { data } = await db.from("services").select("service_id,service_name,price,duration_minutes")
    .eq("business_id", res.locals.booking.id).order("service_name").throwOnError();
  res.json({ services: data });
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
  res.json({ staff: team.map(({user_id, ...s}) => ({ ...s, full_name: names.get(user_id) ?? "Professional" })) });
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
  if (!team.length || !service.data) return unavailable;
  const [links, settings, shifts, breaks, bookings] = await Promise.all([
    db.from("staff_services").select("service_id").match(staff).throwOnError(),
    db.from("salon_settings").select("opening_time,closing_time").eq("business_id",business_id).maybeSingle().throwOnError(),
    db.from("staff_schedules").select("days_of_week,start_time,end_time").match(staff).throwOnError(),
    db.from("staff_breaks").select("start_time,end_time").match(staff).eq("break_date",date).throwOnError(),
    db.from("appointments").select("start_time,end_time").match(staff).eq("appointment_date",date)
      .in("status",["pending","confirmed","checked_in","completed"]).throwOnError(),
  ]);
  if (!settings.data || (links.data.length && !links.data.some(l => l.service_id === serviceId)))
    return unavailable;
  return { service: service.data, slots: slotsFor(date, service.data.duration_minutes, settings.data.opening_time,
    settings.data.closing_time, shifts.data, [...breaks.data,...bookings.data]) };
}

const unavailable: ErrorRequestHandler = (_error, _req, res, _next) => {
  res.status(503).json({ error: "Business service unavailable" });
};
router.use(unavailable);
export default router;
