import staffPortal from "./routes/staffPortal.js";
import express from "express";

import { createCipheriv, createHash, createDecipheriv, randomBytes } from "node:crypto";

import { google } from "googleapis";


import dotenv from "dotenv";

import { rateLimit } from "express-rate-limit";

import { supabaseAdmin } from "./config/supabaseAdmin.js";

import { requireAuth } from "./middleware/requireAuth.js";

import { requireAdmin } from "./middleware/requireAdmin.js";

import { requireStaff } from "./middleware/requireStaff.js";

import { writeAuditLog } from "./utils/auditLog.js";
import adminReportsRouter from "./routes/adminReports.js";
import adminBusinessRouter from "./routes/adminBusiness.js";
import helmet from "helmet";
import { businessId, inBusiness, requireBusiness, requireCustomerBusiness, uuid } from "./middleware/requireBusiness.js";
import { schedule } from "./services/weeklyHours.js";
import businesses, { availableSlots, professionals, onlineServices } from "./routes/businesses.js";

dotenv.config();

export const app = express();

const PORT = Number(process.env.PORT) || 5000;

const appointmentFields = "appointment_id, customer_id, staff_id, service_id, appointment_date, start_time, end_time, status, payment_status, total_amount, tip_amount, notes, created_at";

const activeStatuses = ["pending", "confirmed", "checked_in", "completed"];

const statuses = [...activeStatuses, "cancelled", "no_show"];

const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Nairobi" });

const isDate = (x: unknown): x is string => typeof x === "string" && /^\d{4}-\d{2}-\d{2}$/.test(x);

const isTime = (x: unknown): x is string => typeof x === "string" && /^\d{2}:\d{2}(:\d{2})?$/.test(x);

const isMoney = (x: unknown) => typeof x === "number" && Number.isFinite(x) && x >= 0;

const serviceAuditData = (row: Record<string, unknown>) => ({ service_id: row.service_id, service_name: row.service_name, price: row.price, duration_minutes: row.duration_minutes });

const staffAuditData = (row: Record<string, unknown>) => ({ staff_id: row.staff_id, staff_type: row.staff_type, specialty: row.specialty, is_active: row.is_active, show_tips:row.show_tips });

const appointmentAuditData = (row: Record<string, unknown>) => ({ appointment_id: row.appointment_id, customer_id: row.customer_id, staff_id: row.staff_id, service_id: row.service_id, appointment_date: row.appointment_date, start_time: row.start_time, end_time: row.end_time, status: row.status, payment_status: row.payment_status, total_amount: row.total_amount });

const settingsAuditData = (row: Record<string, unknown>) => ({ setting_id: row.setting_id, salon_name: row.salon_name, location: row.location, opening_time: row.opening_time, closing_time: row.closing_time, currency: row.currency });

import cors from "cors";
import { deployedWebsite, teamInviteUrl } from "./services/teamInvite.js";

// Allow both local development and deployed frontend
const allowedOrigins = [
  "http://localhost:5173",
  deployedWebsite,
];

app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
    exposedHeaders: ["Server-Timing"],
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "X-Business-Id", "X-Business-Slug"],
  })
);

app.use(helmet());
app.use(express.json());
app.use("/api", (req, res, next) => {
  const start = performance.now();
  res.set("Cache-Control", "private, no-store");
  const origin = req.get("Origin");
  if (origin && allowedOrigins.includes(origin)) res.set("Timing-Allow-Origin", origin);
  const send = res.send.bind(res);
  res.send = body => {
    if (!res.headersSent) res.set("Server-Timing", "app;dur=" + (performance.now() - start).toFixed(1));
    return send(body);
  };
  next();
});
app.use("/api", businesses);
app.use("/api/staff",staffPortal);



type DecoratedAppointment = Record<string, unknown> & { customer: Record<string, unknown> | null; staff: Record<string, unknown> | null; service: Record<string, unknown> | null };

async function decorate(rows: Record<string, unknown>[]): Promise<DecoratedAppointment[]> {

  if (!rows.length) return [];

  const ids = (field: string) => [...new Set(rows.map((r) => String(r[field])))];

  const [customers, staff, services] = await Promise.all([

    supabaseAdmin.from("business_profiles").select("user_id, full_name, email").eq("business_id", businessId()).in("user_id", ids("customer_id")),

    supabaseAdmin.from("staff").select("staff_id, user_id").eq("business_id", businessId()).in("staff_id", ids("staff_id")),

    supabaseAdmin.from("services").select("service_id, service_name, duration_minutes, price").eq("business_id", businessId()).in("service_id", ids("service_id")),

  ]);

  if (customers.error || staff.error || services.error) throw new Error("Unable to load booking details");

  const map = <T extends { [key: string]: unknown }>(items: T[], key: string) => new Map(items.map((x) => [String(x[key]), x]));

  const customerMap = map((customers.data ?? []) as Record<string, unknown>[], "user_id");

  const staffLinks = (staff.data ?? []) as { staff_id: string; user_id: string }[];

  const { data: staffProfiles, error: staffProfileError } = staffLinks.length

    ? await supabaseAdmin.from("business_profiles").select("user_id, full_name, email").eq("business_id", businessId()).in("user_id", staffLinks.map((x) => x.user_id))

    : { data: [], error: null };

  if (staffProfileError) throw staffProfileError;

  const profileMap = map((staffProfiles ?? []) as Record<string, unknown>[], "user_id");

  const staffMap = new Map(staffLinks.map((x) => [String(x.staff_id), profileMap.get(String(x.user_id)) ?? null]));

  const serviceMap = map((services.data ?? []) as Record<string, unknown>[], "service_id");

  return rows.map((r) => ({ ...r, customer: customerMap.get(String(r.customer_id)) ?? null, staff: staffMap.get(String(r.staff_id)) ?? null, service: serviceMap.get(String(r.service_id)) ?? null }));

}

async function hasClash(staffId: string, date: string, start: string, end: string) {

  const { data, error } = await supabaseAdmin.from("appointments").select("appointment_id").eq("business_id", businessId()).eq("staff_id", staffId).eq("appointment_date", date).in("status", activeStatuses).lt("start_time", end).gt("end_time", start);

  if (error) throw error;

  return Boolean(data?.length);

}

app.get("/", (_req, res) => res.send("Bookify API is running."));

app.get("/api/health", (_req, res) => res.json({ success: true, message: "Bookify API connected" }));

const emailCheckLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: "draft-8", legacyHeaders: false, message: { success: false, message: "Too many requests. Please try again later." } });

app.post("/api/auth/check-email", emailCheckLimiter, async (req, res) => {

  const email = req.body?.email;

  if (typeof email !== "string" || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return res.status(400).json({ success: false, message: "Please enter a valid email address." });

  const { data, error } = await supabaseAdmin.from("users").select("user_id").eq("email", email.trim().toLowerCase()).maybeSingle();

  if (error) return res.status(500).json({ success: false, message: "Unable to check email availability." });

  return res.json({ success: true, exists: Boolean(data), message: data ? "This email is already registered." : "Email is available." });

});

app.get("/api/services", requireAuth, requireCustomerBusiness, async (_req, res) => {

  const { data, error } = await supabaseAdmin.from("services").select("service_id, service_name, price, duration_minutes").eq("business_id", businessId()).order("service_name");

  if (error) return res.status(500).json({ success: false, message: "Unable to fetch services." });

  res.json({ success: true, services: await onlineServices(businessId(),data ?? []), currency: "KES" });

});

// CUSTOMER ROUTES — used by Client/src/pages/Dashboard.tsx.

app.get("/api/barbers", requireAuth, requireCustomerBusiness, async (_req, res) => {

  try {

    const team = await professionals(businessId());

    const ids = (team ?? []).map((x) => x.user_id).filter(Boolean);

    const { data: profiles, error: profileError } = ids.length

      ? await supabaseAdmin.from("business_profiles").select("user_id, full_name").eq("business_id", businessId()).in("user_id", ids)

      : { data: [], error: null };

    if (profileError) throw profileError;

    const names = new Map((profiles ?? []).map((x) => [x.user_id, x.full_name]));

    res.json({ barbers: (team ?? []).map((x) => ({

      staff_id: x.staff_id, full_name: names.get(x.user_id) ?? "Professional",

      staff_type: x.staff_type, specialty: x.specialty,

    })) });

  } catch (error) { console.error("Barbers:", error); res.status(500).json({ error: "Unable to load professionals" }); }

});

app.get("/api/customer/dashboard", requireAuth, requireCustomerBusiness, async (_req, res) => {

  try {

    const customerId = res.locals.user.id;

    const { data, error } = await supabaseAdmin.from("appointments")

      .select(appointmentFields).eq("business_id", businessId()).eq("customer_id", customerId)

      .order("appointment_date", { ascending: false }).order("start_time", { ascending: false }).limit(200);

    if (error) throw error;

    const appointments = await decorate((data ?? []) as Record<string, unknown>[]);

    const now = new Date();

    const date = today();

    const upcoming = [...appointments]

      .filter((x) => !["cancelled", "no_show", "completed"].includes(String(x.status)) &&

        `${String(x.appointment_date)}T${String(x.start_time)}` >= `${date}T${now.toLocaleTimeString("en-GB", { timeZone: "Africa/Nairobi", hour12: false })}`)

      .sort((a, b) => `${a.appointment_date} ${a.start_time}`.localeCompare(`${b.appointment_date} ${b.start_time}`))[0] ?? null;

    const year = date.slice(0, 4);

    const completed = appointments.filter((x) => x.status === "completed");

    const visitsThisYear = completed.filter((x) => String(x.appointment_date).startsWith(year)).length;

    const counts = new Map<string, { name: string; count: number }>();

    for (const item of completed) {

      const service = item.service as { service_name?: string } | null;

      if (!service?.service_name) continue;

      const old = counts.get(service.service_name);

      counts.set(service.service_name, { name: service.service_name, count: (old?.count ?? 0) + 1 });

    }

    const favouriteService = [...counts.values()].sort((a, b) => b.count - a.count)[0] ?? null;

    res.json({ appointments, upcoming, metrics: { visitsThisYear, favouriteService } });

  } catch (error) { console.error("Customer dashboard:", error); res.status(500).json({ error: "Unable to load customer dashboard" }); }

});

const toMinutes = (value: string): number => {

  const [h = 0, m = 0] = value.split(":").map(Number);

  return h * 60 + m;

};

const toClock = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}:00`;

app.get("/api/customer/availability", requireAuth, requireCustomerBusiness, async (req, res) => {

  const { staffId, serviceId, date } = req.query;

  if (!uuid(staffId) || !uuid(serviceId) || !isDate(date) || date < today())

    return res.status(400).json({ error: "Valid professional, service and future date required" });

  try {

    const result = await availableSlots(businessId(), staffId, serviceId, date);

    res.json({ slots: result.slots });

  } catch (error) { console.error("Availability:", error); res.status(500).json({ error: "Unable to load availability" }); }

});

app.post("/api/customer/appointments", requireAuth, requireCustomerBusiness, async (req, res) => {

  const { staffId, serviceId, appointmentDate, startTime } = req.body ?? {};

  if (!uuid(staffId) || !uuid(serviceId) || !isDate(appointmentDate) ||

      appointmentDate < today() || !isTime(startTime))

    return res.status(400).json({ error: "Valid booking details are required" });

  try {

    const { slots, service } = await availableSlots(businessId(), staffId, serviceId, appointmentDate);

    const normalizedTime = toClock(toMinutes(startTime));

    // Availability uses HH:mm, while persisted times include seconds.
    if (!service || !slots.includes(normalizedTime.slice(0, 5)))

      return res.status(409).json({ error: "This time is no longer available. Please choose another slot." });

    const endTime = toClock(toMinutes(normalizedTime) + Number(service.duration_minutes));

    if (await hasClash(staffId, appointmentDate, normalizedTime, endTime))

      return res.status(409).json({ error: "The selected professional is already booked" });

    await supabaseAdmin.from("business_customers")
      .upsert({ business_id: businessId(), customer_id: res.locals.user.id },
        { onConflict: "business_id,customer_id", ignoreDuplicates: true }).throwOnError();
    const { data, error } = await supabaseAdmin.from("appointments").insert({ business_id: businessId(),

      customer_id: res.locals.user.id, staff_id: staffId, service_id: serviceId,

      appointment_date: appointmentDate, start_time: normalizedTime, end_time: endTime,
      total_amount: service.price, status: "confirmed", payment_status: "unpaid",
    }).select(appointmentFields).single();

    // 23P01 = the database blocked an overlapping booking (someone else got the slot first)
    if (error?.code === "23P01")
      return res.status(409).json({ error: "Sorry, that time was just taken. Please choose another slot." });
    if (error) throw error;
    try {
      await writeAuditLog({ actorUserId: res.locals.user.id, action: "CREATE_APPOINTMENT",
        entityType: "appointments", entityId: String(data.appointment_id),
        newData: appointmentAuditData(data as Record<string, unknown>) });
    } catch (auditError) { console.error("Booking audit failed:", auditError); }
    await trySyncAppointmentToGoogle(String(data.appointment_id));
    res.status(201).json({ appointment: (await decorate([data as Record<string, unknown>]))[0] });
  } catch (error) { console.error("Create booking:", error); res.status(500).json({ error: "Unable to create appointment" }); }
});

// Google Calendar sync: confirmed bookings only. Never fail the booking if Google fails.

// Requires appointments.google_calendar_event_id TEXT (see accompanying SQL).

async function syncAppointmentToGoogle(appointmentId: string): Promise<void> {

  const { data: appointment, error } = await supabaseAdmin.from("appointments")

    .select("appointment_id, customer_id, staff_id, service_id, appointment_date, start_time, end_time, status, google_calendar_event_id").eq("business_id", businessId())

    .eq("appointment_id", appointmentId).maybeSingle();

  if (error) throw error;

  if (!appointment) return;

  const { data: connection, error: connectionError } = await supabaseAdmin.from("google_calendar_connections")

    .select("refresh_token").eq("user_id", appointment.customer_id).maybeSingle();

  if (connectionError) throw connectionError;

  if (!connection?.refresh_token) return; // Customer has not connected Google Calendar.

  const auth = googleClient();

  auth.setCredentials({ refresh_token: decryptToken(connection.refresh_token) });

  const calendar = google.calendar({ version: "v3", auth });

  let eventId = appointment.google_calendar_event_id as string | null;
  if (eventId) {
    // Reject stale or mislinked IDs before mutating a customer's shared calendar.
    try {
      const { data } = await calendar.events.get({ calendarId: "primary", eventId });
      const tags = data.extendedProperties?.private;
      const owned = tags?.businessId === businessId() && tags?.appointmentId === appointmentId;
      const legacy = !tags?.businessId && !tags?.appointmentId &&
        data.description?.endsWith("Booking ID: " + appointmentId);
      if (!owned && !legacy) throw Error("Calendar event ownership mismatch");
    } catch (e: any) {
      if (e?.code !== 404 && e?.response?.status !== 404) throw e;
      eventId = null;
    }
  }

  if (["cancelled", "no_show"].includes(appointment.status)) {

    if (eventId) {

      try { await calendar.events.delete({ calendarId: "primary", eventId }); }

      catch (e: any) { if (e?.code !== 404 && e?.response?.status !== 404) throw e; }

      const { error: clearError } = await supabaseAdmin.from("appointments")

        .update({ google_calendar_event_id: null }).eq("business_id", businessId()).eq("appointment_id", appointmentId);

      if (clearError) throw clearError;

    }

    return;

  }

  if (appointment.status !== "confirmed" && appointment.status !== "checked_in" && appointment.status !== "completed") return;

  const [{ data: service, error: serviceError }, { data: staff, error: staffError }] = await Promise.all([

    supabaseAdmin.from("services").select("service_name").eq("business_id", businessId()).eq("service_id", appointment.service_id).maybeSingle(),

    supabaseAdmin.from("staff").select("user_id").eq("business_id", businessId()).eq("staff_id", appointment.staff_id).maybeSingle(),

  ]);

  if (serviceError || staffError) throw serviceError ?? staffError;

  let staffName = "Your stylist";

  if (staff?.user_id) {

    const { data: profile } = await supabaseAdmin.from("business_profiles")

      .select("full_name").eq("business_id", businessId()).eq("user_id", staff.user_id).maybeSingle();

    staffName = profile?.full_name ?? staffName;

  }

  const date = String(appointment.appointment_date);

  const start = String(appointment.start_time).slice(0, 8);

  const end = String(appointment.end_time).slice(0, 8);

const event = {
  extendedProperties: { private: { businessId: businessId(), appointmentId } },
  summary: `Bookify: ${service?.service_name ?? "Salon appointment"}`,

  description: `Appointment with ${staffName}. Booking ID: ${appointmentId}`,

  start: {
    dateTime: `${date}T${start}+03:00`,
    timeZone: "Africa/Nairobi",
  },

  end: {
    dateTime: `${date}T${end}+03:00`,
    timeZone: "Africa/Nairobi",
  },

  reminders: {
    useDefault: false,
    overrides: [
      {
        method: "popup",
        minutes: 1440, // 24 hours before
      },
      {
        method: "popup",
        minutes: 30, // 30 minutes before
      },
    ],
  },
};

  if (eventId) {

    try {

      await calendar.events.update({ calendarId: "primary", eventId, requestBody: event });

      return;

    } catch (e: any) {

      if (e?.code !== 404 && e?.response?.status !== 404) throw e;

    }

  }

  const result = await calendar.events.insert({ calendarId: "primary", requestBody: event });

  if (!result.data.id) throw new Error("Google Calendar did not return an event ID");

  const { error: saveError } = await supabaseAdmin.from("appointments")

    .update({ google_calendar_event_id: result.data.id }).eq("business_id", businessId()).eq("appointment_id", appointmentId);

  if (saveError) throw saveError;

}

async function trySyncAppointmentToGoogle(appointmentId: string): Promise<void> {

  try { await syncAppointmentToGoogle(appointmentId); }

  catch (error) { console.error("Google Calendar sync failed"); }

}

async function syncExistingConfirmedAppointments(userId: string): Promise<void> {

  const { data, error } = await supabaseAdmin.from("appointments")

    .select("appointment_id").eq("business_id", businessId()).eq("customer_id", userId)

    .in("status", ["confirmed", "checked_in"])

    .gte("appointment_date", today()).limit(100);

  if (error) throw error;

  for (const item of data ?? []) await trySyncAppointmentToGoogle(String(item.appointment_id));

}

app.get("/api/admin/dashboard", requireAuth, requireBusiness, requireAdmin, async (_req, res) => {

  try {

    const date = today();

    const start = new Date(`${date}T00:00:00Z`);
    const weekday = start.getUTCDay();
    start.setUTCDate(start.getUTCDate() - ((weekday + 6) % 7));
    const localTime = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Africa/Nairobi", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
    }).format(new Date());

    const week = start.toISOString().slice(0, 10);

    const [profile, service, firstBooking, hours, day, weekly, team, shifts] = await Promise.all([
      supabaseAdmin.from("salon_settings").select("salon_name, location, opening_time, closing_time").eq("business_id", businessId()).limit(1).maybeSingle(),
      supabaseAdmin.from("services").select("service_id").eq("business_id", businessId()).limit(1),
      supabaseAdmin.from("appointments").select("appointment_id").eq("business_id", businessId()).limit(1),
      supabaseAdmin.from("staff_schedules").select("staff_id, start_time, end_time").eq("business_id", businessId()).eq("days_of_week", weekday),


      supabaseAdmin.from("appointments").select(appointmentFields).eq("business_id", businessId()).eq("appointment_date", date).order("start_time"),

      supabaseAdmin.from("appointments").select("total_amount, status, payment_status").eq("business_id", businessId()).gte("appointment_date", week).lte("appointment_date", date),

      supabaseAdmin.from("staff").select("staff_id").eq("business_id", businessId()).eq("is_active", true),
      supabaseAdmin.from("staff_schedules").select("staff_id").eq("business_id", businessId()).eq("days_of_week", weekday).lte("start_time", localTime).gt("end_time", localTime),

    ]);

    if (day.error || weekly.error || team.error || shifts.error) {

      console.error("Dashboard queries failed", { day: day.error, weekly: weekly.error, team: team.error, shifts: shifts.error });

      return res.status(500).json({ error: "Dashboard query failed" });

    }

    const dailyRows = (day.data ?? []) as Record<string, unknown>[];

    const weeklyRevenue = (weekly.data ?? []).filter((x) => x.status === "completed" && x.payment_status === "paid").reduce((sum, x) => sum + Number(x.total_amount), 0);

    const scheduled = new Set((shifts.data ?? []).map((shift) => shift.staff_id));
    const onShiftStaff = (team.data ?? []).filter((member) => scheduled.has(member.staff_id)).length;
    const customerIds = [...new Set(dailyRows.filter((row) => row.status === "completed").map((row) => String(row.customer_id)))];
    const activeIds = new Set((team.data ?? []).map((member) => String(member.staff_id)));
    const [appointments, previousVisits] = await Promise.all([
      decorate(dailyRows),
      Promise.all(customerIds.map((id) => supabaseAdmin.from("appointments").select("appointment_id").eq("business_id", businessId())
        .eq("customer_id", id).eq("status", "completed").lt("appointment_date", date).limit(1))),
    ]);
    const setup = {
      profile: Boolean(profile.data?.salon_name && profile.data.location),
      service: Boolean(service.data?.length),
      team: activeIds.size > 0,
      hours: Boolean(profile.data?.opening_time && profile.data.closing_time && profile.data.opening_time < profile.data.closing_time),
      appointment: Boolean(firstBooking.data?.length),
    };
    const returning = previousVisits.filter((visit) => visit.data?.length).length;
    const customerCounts = previousVisits.some((visit) => visit.error) ? undefined : { new: customerIds.length - returning, returning };
    const minute = (time: unknown) => {
      const [hour = Number.NaN, minute = Number.NaN] = String(time).split(":").map(Number);
      return hour * 60 + minute;
    };
    let scheduledMinutes = 0;
    let bookedMinutes = 0;
    for (const id of activeIds) {
      const scheduled = new Set<number>();
      const booked = new Set<number>();
      for (const shift of hours.data ?? []) {
        if (String(shift.staff_id) !== id) continue;
        for (let t = minute(shift.start_time); t < minute(shift.end_time); t++) scheduled.add(t);
      }
      for (const row of appointments) {
        if (String(row.staff_id) !== id || ["cancelled", "no_show"].includes(String(row.status))) continue;
        for (let t = minute(row.start_time); t < minute(row.end_time); t++) {
          if (scheduled.has(t)) booked.add(t);
        }
      }
      scheduledMinutes += scheduled.size;
      bookedMinutes += booked.size;
    }
    const utilization = hours.error || !scheduledMinutes ? null : Math.round(100 * bookedMinutes / scheduledMinutes);
    res.json({ date, currency: "KES", setup, customerCounts, utilization, metrics: { onShiftStaff, todayAppointments: appointments.filter((x) => !["cancelled", "no_show"].includes(String(x.status))).length, weeklyRevenue, activeStaff: team.data?.length ?? 0, nextAppointment: appointments.find((x) => ["confirmed", "checked_in"].includes(String(x.status))) ?? null }, appointments });

  } catch (error) { console.error(error); res.status(500).json({ error: "Unable to load dashboard" }); }

});

app.get("/api/admin/appointments", requireAuth, requireBusiness, requireAdmin, async (req, res) => {

  try {

    let query = supabaseAdmin.from("appointments").select(appointmentFields).eq("business_id", businessId()).order("appointment_date").order("start_time").limit(250);

    if (isDate(req.query.date)) {
      query = query.eq("appointment_date", req.query.date);
    } else if (req.query.from !== undefined || req.query.to !== undefined) {
      const { from, to } = req.query;
      if (!isDate(from) || !isDate(to) || from > to || Date.parse(to) - Date.parse(from) > 30 * 86400000) {
        return res.status(400).json({ error: "Provide a date range of up to 31 days" });
      }
      query = query.gte("appointment_date", from).lte("appointment_date", to);
    }

    const { data, error } = await query; if (error) throw error;

    res.json({ appointments: await decorate((data ?? []) as Record<string, unknown>[]), currency: "KES" });

  } catch (error) { console.error(error); res.status(500).json({ error: "Unable to load appointments" }); }

});

app.post("/api/admin/appointments", requireAuth, requireBusiness, requireAdmin, async (req, res) => {

  try {

    const { customerId, staffId, serviceId, appointmentDate, startTime, endTime, notes } = req.body ?? {};

    if (![customerId, staffId, serviceId].every((x) => typeof x === "string") || !isDate(appointmentDate) || !isTime(startTime) || !isTime(endTime) || startTime >= endTime) return res.status(400).json({ error: "Valid customer, staff, service, date and time are required" });

    if (!uuid(customerId) || !uuid(staffId) || !uuid(serviceId)) return res.sendStatus(400);
    const [{ data: customer }, { service }] = await Promise.all([
      supabaseAdmin.from("business_customers").select("customer_id")
        .eq("business_id",businessId()).eq("customer_id",customerId).maybeSingle().throwOnError(),
      availableSlots(businessId(),staffId,serviceId,appointmentDate),
    ]);
    if (!customer || !service) return res.status(400).json({ error: "Invalid customer, professional or service" });

    if (await hasClash(staffId, appointmentDate, startTime, endTime)) return res.status(409).json({ error: "This staff member is already booked at that time" });

    const { data, error } = await supabaseAdmin.from("appointments").insert({ business_id: businessId(), customer_id: customerId, staff_id: staffId, service_id: serviceId, appointment_date: appointmentDate, start_time: startTime, end_time: endTime, notes: typeof notes === "string" ? notes.trim() || null : null, total_amount: service.price, status: "confirmed", payment_status: "unpaid" }).select(appointmentFields).single();

    if (error) throw error;

    await writeAuditLog({ actorUserId: res.locals.user.id, action: "CREATE_APPOINTMENT", entityType: "appointments", entityId: String(data.appointment_id), newData: appointmentAuditData(data as Record<string, unknown>) });

    await trySyncAppointmentToGoogle(String(data.appointment_id));

    res.status(201).json({ appointment: (await decorate([data as Record<string, unknown>]))[0] });

  } catch (error) { console.error(error); res.status(500).json({ error: "Unable to create appointment" }); }

});

app.patch("/api/admin/appointments/:id", requireAuth, requireBusiness, requireAdmin, async (req, res) => {

  const { status, paymentStatus, notes } = req.body ?? {};

  if ((status !== undefined && !statuses.includes(status)) || (paymentStatus !== undefined && !["unpaid", "paid", "refunded"].includes(paymentStatus)) || (notes !== undefined && typeof notes !== "string")) return res.status(400).json({ error: "Invalid appointment update" });

  const update: Record<string, unknown> = {}; if (status !== undefined) update.status = status; if (paymentStatus !== undefined) update.payment_status = paymentStatus; if (notes !== undefined) update.notes = notes.trim() || null;

  if (!Object.keys(update).length) return res.status(400).json({ error: "Provide an appointment change" });

  const { data: previous, error: previousError } = await supabaseAdmin.from("appointments").select(appointmentFields).eq("business_id", businessId()).eq("appointment_id", req.params.id).maybeSingle();

  if (previousError) return res.status(500).json({ error: "Unable to load appointment" });

  if (!previous) return res.status(404).json({ error: "Appointment not found" });

  const { data, error } = await supabaseAdmin.from("appointments").update(update).eq("business_id", businessId()).eq("appointment_id", req.params.id).select(appointmentFields).maybeSingle();

  if (error) return res.status(500).json({ error: "Unable to update appointment" }); if (!data) return res.status(404).json({ error: "Appointment not found" });

  await writeAuditLog({ actorUserId: res.locals.user.id, action: "UPDATE_APPOINTMENT", entityType: "appointments", entityId: String(data.appointment_id), oldData: appointmentAuditData(previous as Record<string, unknown>), newData: appointmentAuditData(data as Record<string, unknown>) });

  await trySyncAppointmentToGoogle(String(data.appointment_id));

  res.json({ appointment: (await decorate([data as Record<string, unknown>]))[0] });

});

app.get("/api/admin/team", requireAuth, requireBusiness, requireAdmin, async (_req, res) => {

  const { data: staff, error } = await supabaseAdmin.from("staff").select("staff_id, user_id, staff_type, specialty, is_active").eq("business_id", businessId()).order("staff_type");

  if (error) return res.status(500).json({ error: "Unable to load team" });

  const profileResult = staff?.length ? await supabaseAdmin.from("business_profiles").select("user_id, full_name, email").eq("business_id", businessId()).in("user_id", staff.map((x) => x.user_id)) : { data: [] };

  const profiles = new Map((profileResult.data ?? []).map((x) => [x.user_id, x]));

  res.json({ staff: (staff ?? []).map((x) => ({ ...x, profile: profiles.get(x.user_id) ?? null })) });

});

app.get("/api/admin/team/schedule", requireAuth, requireBusiness, requireAdmin, async (_req, res) => {
  const pageSize = 500;
  const shifts = [];
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await supabaseAdmin.from("staff_schedules")
      .select("schedule_id, staff_id, days_of_week, start_time, end_time").eq("business_id", businessId())
      .order("schedule_id").range(offset, offset + pageSize - 1);
    if (error) return res.status(500).json({ error: "Unable to load team schedules" });
    shifts.push(...data);
    if (data.length < pageSize) break;
  }
  res.json({ shifts });
});

app.post("/api/admin/staff", requireAuth, requireBusiness, requireAdmin, async (req, res) => {

  try {

    const { fullName, email, staffType, specialty } = req.body ?? {};

    if (typeof fullName !== "string" || !fullName.trim() || typeof email !== "string" || !email.trim() || !["barber", "stylist"].includes(staffType) || (specialty !== undefined && typeof specialty !== "string")) return res.status(400).json({ error: "Invalid staff details" });

    const normalized = email.trim().toLowerCase();

    const { data: existing, error: lookupError } = await supabaseAdmin.from("users").select("user_id").eq("email", normalized).maybeSingle();

    if (lookupError) throw lookupError;
    if (existing && uuid(req.body.setupKey)) {
      const {data} = await supabaseAdmin.from("staff").select("staff_id")
        .match({business_id:businessId(),user_id:existing.user_id,setup_key:req.body.setupKey}).maybeSingle().throwOnError();
      if (data) return res.json({staffId:data.staff_id});
    }
    if (existing) return res.status(409).json({ error: "An account with this email already exists" });

    const { data: invite, error: inviteError } = await supabaseAdmin.auth.admin.inviteUserByEmail(normalized, { data: { full_name: fullName.trim() }, redirectTo: teamInviteUrl(req.get("Origin")) });

    if (inviteError || !invite.user) return res.status(400).json({ error: "Unable to invite staff" });

    const userId = invite.user.id;

    // The auth trigger creates a global identity. Only the tenant membership conveys staff access.
    const { data: staffId } = await supabaseAdmin.rpc("provision_business_staff", {
      p_business: businessId(), p_actor: res.locals.user.id, p_user: userId,
      p_type: staffType, p_specialty: specialty?.trim() || null,
    }).throwOnError();

    if (uuid(req.body.setupKey)) await supabaseAdmin.from("staff").update({setup_key:req.body.setupKey})
      .match({business_id:businessId(),staff_id:staffId}).throwOnError();
    await writeAuditLog({ actorUserId: res.locals.user.id, action: "CREATE_STAFF", entityType: "staff", entityId: staffId, newData: { staff_id: staffId, staff_type: staffType, specialty: specialty?.trim() || null, is_active: true } });

    res.status(201).json({ message: "Staff invitation sent successfully", staffId });

  } catch (error) { console.error(error); res.status(500).json({ error: "Unable to create staff member" }); }

});

app.post("/api/admin/staff/:id/announcements", requireAuth, requireBusiness, requireAdmin, async(req,res)=>{
  const {title, detail}=req.body??{};
  if(!uuid(req.params.id)||typeof title!=="string"||!title.trim()||title.length>120||
    typeof detail!=="string"||!detail.trim()||detail.length>2000)
    return res.status(400).json({error:"Invalid announcement"});
  const recipient={business_id:businessId(),staff_id:req.params.id};
  const {data}=await supabaseAdmin.from("staff").select("staff_id").match(recipient)
    .eq("is_active",true).maybeSingle().throwOnError();
  if(!data)return res.sendStatus(404);
  await supabaseAdmin.from("staff_notices").insert({...recipient,kind:"Studio",
    title:title.trim(),detail:detail.trim()}).throwOnError();
  res.status(201).json({ok:true});
});

app.patch("/api/admin/staff/:id", requireAuth, requireBusiness, requireAdmin, async (req, res) => {

  const { isActive, specialty, staffType, showTips } = req.body ?? {};

  if ((isActive !== undefined && typeof isActive !== "boolean") || (specialty !== undefined && typeof specialty !== "string") || (staffType !== undefined && !["barber", "stylist"].includes(staffType))) return res.status(400).json({ error: "Invalid staff update" });

  const update: Record<string, unknown> = {}; if (isActive !== undefined) update.is_active = isActive; if (specialty !== undefined) update.specialty = specialty.trim() || null; if (staffType !== undefined) update.staff_type = staffType;

  if (showTips !== undefined) {
    if(res.locals.business.role !== "owner") return res.sendStatus(403);
    if(typeof showTips !== "boolean") return res.sendStatus(400);
    update.show_tips=showTips;
  }
  if (!Object.keys(update).length) return res.status(400).json({ error: "Provide a staff change" });

  const { data: previous, error: previousError } = await supabaseAdmin.from("staff").select("staff_id, staff_type, specialty, is_active, show_tips").eq("business_id", businessId()).eq("staff_id", req.params.id).maybeSingle();

  if (previousError) return res.status(500).json({ error: "Unable to load staff member" });

  if (!previous) return res.status(404).json({ error: "Staff member not found" });

  const { data, error } = await supabaseAdmin.from("staff").update(update).eq("business_id", businessId()).eq("staff_id", req.params.id).select("staff_id, staff_type, specialty, is_active, show_tips").maybeSingle();

  if (error) return res.status(500).json({ error: "Unable to update staff member" }); if (!data) return res.status(404).json({ error: "Staff member not found" });

  await writeAuditLog({ actorUserId: res.locals.user.id, action: "UPDATE_STAFF", entityType: "staff", entityId: String(data.staff_id), oldData: staffAuditData(previous as Record<string, unknown>), newData: staffAuditData(data as Record<string, unknown>) });

  res.json({ staff: data });

});

app.get("/api/admin/services", requireAuth, requireBusiness, requireAdmin, async (_req, res) => { const { data, error } = await supabaseAdmin.from("services").select("service_id, service_name, price, duration_minutes").eq("business_id", businessId()).order("service_name"); if (error) return res.status(500).json({ error: "Unable to load services" }); res.json({ services: data, currency: "KES" }); });

app.post("/api/admin/services", requireAuth, requireBusiness, requireAdmin, async (req, res) => { const { serviceName, price, durationMinutes } = req.body ?? {}; if (typeof serviceName !== "string" || !serviceName.trim() || !isMoney(price) || !Number.isInteger(durationMinutes) || durationMinutes < 5) return res.status(400).json({ error: "A name, KES price and duration are required" });
  const key=req.body.setupKey;
  if (key!==undefined && !uuid(key)) return res.sendStatus(400);
  const values={business_id: businessId(), service_name: serviceName.trim(), price, duration_minutes: durationMinutes};
  const services=supabaseAdmin.from("services");
  const insert=key ? services.upsert({...values,setup_key:key},{onConflict:"business_id,setup_key"}) : services.insert(values);
  const { data, error } = await insert.select("service_id, service_name, price, duration_minutes").single(); if (error) return res.status(500).json({ error: "Unable to create service" }); await writeAuditLog({ actorUserId: res.locals.user.id, action: "CREATE_SERVICE", entityType: "services", entityId: String(data.service_id), newData: serviceAuditData(data as Record<string, unknown>) }); res.status(201).json({ service: data }); });

app.patch("/api/admin/services/:id", requireAuth, requireBusiness, requireAdmin, async (req, res) => { const { serviceName, price, durationMinutes } = req.body ?? {}; if ((serviceName !== undefined && (typeof serviceName !== "string" || !serviceName.trim())) || (price !== undefined && !isMoney(price)) || (durationMinutes !== undefined && (!Number.isInteger(durationMinutes) || durationMinutes < 5))) return res.status(400).json({ error: "Invalid service update" }); const update: Record<string, unknown> = {}; if (serviceName !== undefined) update.service_name = serviceName.trim(); if (price !== undefined) update.price = price; if (durationMinutes !== undefined) update.duration_minutes = durationMinutes; if (!Object.keys(update).length) return res.status(400).json({ error: "Provide a service change" }); const { data: previous, error: previousError } = await supabaseAdmin.from("services").select("service_id, service_name, price, duration_minutes").eq("business_id", businessId()).eq("service_id", req.params.id).maybeSingle(); if (previousError) return res.status(500).json({ error: "Unable to load service" }); if (!previous) return res.status(404).json({ error: "Service not found" }); const { data, error } = await supabaseAdmin.from("services").update(update).eq("business_id", businessId()).eq("service_id", req.params.id).select("service_id, service_name, price, duration_minutes").maybeSingle(); if (error) return res.status(500).json({ error: "Unable to update service" }); if (!data) return res.status(404).json({ error: "Service not found" }); await writeAuditLog({ actorUserId: res.locals.user.id, action: "UPDATE_SERVICE", entityType: "services", entityId: String(data.service_id), oldData: serviceAuditData(previous as Record<string, unknown>), newData: serviceAuditData(data as Record<string, unknown>) }); res.json({ service: data }); });

app.delete("/api/admin/services/:id", requireAuth, requireBusiness, requireAdmin, async (req, res) => { const { data: previous, error: previousError } = await supabaseAdmin.from("services").select("service_id, service_name, price, duration_minutes").eq("business_id", businessId()).eq("service_id", req.params.id).maybeSingle(); if (previousError) return res.status(500).json({ error: "Unable to load service" }); if (!previous) return res.status(404).json({ error: "Service not found" }); const { count, error: usageError } = await supabaseAdmin.from("appointments").select("appointment_id", { count: "exact", head: true }).eq("business_id", businessId()).eq("service_id", req.params.id); if (usageError) return res.status(500).json({ error: "Unable to check service bookings" }); if ((count ?? 0) > 0) return res.status(409).json({ error: "This service cannot be deleted because it has appointment history." }); const { data, error } = await supabaseAdmin.from("services").delete().eq("business_id", businessId()).eq("service_id", req.params.id).select("service_id").maybeSingle(); if (error) return res.status(500).json({ error: "Unable to delete service" }); if (!data) return res.status(404).json({ error: "Service not found" }); await writeAuditLog({ actorUserId: res.locals.user.id, action: "DELETE_SERVICE", entityType: "services", entityId: String(data.service_id), oldData: serviceAuditData(previous as Record<string, unknown>) }); res.json({ message: "Service deleted" }); });

app.get("/api/admin/settings", requireAuth, requireBusiness, requireAdmin, async (_req, res) => { const { data, error } = await supabaseAdmin.from("salon_settings").select("setting_id, salon_name, location, phone, email, opening_time, closing_time, weekly_hours, currency").eq("business_id", businessId()).limit(1).maybeSingle(); if (error) return res.status(500).json({ error: "Unable to load settings. Run database/schema.sql first." }); res.json({ settings: data }); });

app.patch("/api/admin/settings", requireAuth, requireBusiness, requireAdmin, async (req, res) => { const { salonName, location, phone, email, openingTime, closingTime } = req.body ?? {}; if ([salonName, location, phone, email, openingTime, closingTime].some((x) => x !== undefined && typeof x !== "string")) return res.status(400).json({ error: "Invalid settings update" }); const { data: current, error: currentError } = await supabaseAdmin.from("salon_settings").select("setting_id, salon_name, location, phone, email, opening_time, closing_time, weekly_hours, currency").eq("business_id", businessId()).limit(1).maybeSingle(); if (currentError) return res.status(500).json({ error: "Unable to load settings" }); if (!current) return res.status(400).json({ error: "Salon settings are not initialized. Run database/schema.sql first." }); const update: Record<string, unknown> = {}; if (salonName !== undefined) update.salon_name = salonName.trim(); if (location !== undefined) update.location = location.trim(); if (phone !== undefined) update.phone = phone.trim() || null; if (email !== undefined) update.email = email.trim() || null; if (openingTime !== undefined) update.opening_time = openingTime; if (closingTime !== undefined) update.closing_time = closingTime;
  if(req.body?.weeklyHours !== undefined){
    const times=schedule(req.body.weeklyHours);
    if(!times)return res.status(400).json({error:"Choose an open day and closing times after opening."});
    Object.assign(update,times);
  }
   if (!Object.keys(update).length) return res.status(400).json({ error: "Provide a settings change" }); update.updated_at = new Date().toISOString(); const { data, error } = await supabaseAdmin.from("salon_settings").update(update).eq("business_id", businessId()).eq("setting_id", current.setting_id).select().single(); if (error) return res.status(500).json({ error: "Unable to save settings" }); await writeAuditLog({ actorUserId: res.locals.user.id, action: "UPDATE_SALON_SETTINGS", entityType: "salon_settings", entityId: String(data.setting_id), oldData: settingsAuditData(current as Record<string, unknown>), newData: settingsAuditData(data as Record<string, unknown>) }); res.json({ settings: data }); });

function staffVisit(row:DecoratedAppointment, showTips:boolean) {
  return {...row,tip_amount:showTips?row.tip_amount:undefined,customer:row.customer?{full_name:row.customer.full_name}:null,staff:undefined};
}
app.get("/api/staff/dashboard", requireAuth, requireBusiness, requireStaff, async (req, res) => {

  try {

    const date = isDate(req.query.date) ? req.query.date : today();

    const { data, error } = await supabaseAdmin.from("appointments").select(appointmentFields).eq("business_id", businessId()).eq("staff_id", res.locals.staff.staff_id).eq("appointment_date", date).order("start_time"); if (error) throw error;

    const appointments = await decorate((data ?? []) as Record<string, unknown>[]);

    const completedRevenue = appointments.filter((x) => x.status === "completed" && x.payment_status === "paid").reduce((sum, x) => sum + Number(x.total_amount), 0);
    const weekStart = new Date(`${date}T00:00:00+03:00`); weekStart.setDate(weekStart.getDate() - ((weekStart.getDay() + 6) % 7));
    const week = weekStart.toLocaleDateString("en-CA", { timeZone: "Africa/Nairobi" });
    const { data: weeklyTips, error: tipsError } = await supabaseAdmin.from("appointments").select("tip_amount, status, payment_status").eq("business_id", businessId()).eq("staff_id", res.locals.staff.staff_id).gte("appointment_date", week).lte("appointment_date", date);
    if (tipsError) throw tipsError;
    const tipsThisWeek = (weeklyTips ?? []).filter((x) => x.status === "completed" && x.payment_status === "paid").reduce((sum, x) => sum + Number(x.tip_amount ?? 0), 0);

    const bookedMinutes = appointments.filter((x) => !["cancelled", "no_show"].includes(String(x.status))).reduce((sum, x) => sum + ((Date.parse(`1970-01-01T${String(x.end_time)}`) - Date.parse(`1970-01-01T${String(x.start_time)}`)) / 60000), 0);

    res.json({ date, currency: "KES", staff: res.locals.staff, appointments:appointments.map(a=>staffVisit(a,res.locals.staff.show_tips)), metrics: { appointments: appointments.filter((x) => !["cancelled", "no_show"].includes(String(x.status))).length, bookedMinutes, serviceRevenue: completedRevenue, tipsThisWeek:res.locals.staff.show_tips?tipsThisWeek:undefined } });

  } catch (error) { console.error(error); res.status(500).json({ error: "Unable to load your schedule" }); }

});

app.get("/api/staff/clients", requireAuth, requireBusiness, requireStaff, async (_req, res) => {
  try {
    const { data, error } = await supabaseAdmin.from("appointments").select(appointmentFields).eq("business_id", businessId()).eq("staff_id", res.locals.staff.staff_id).order("appointment_date", { ascending: false }).order("start_time", { ascending: false }).limit(300);
    if (error) throw error;
    const appointments = await decorate((data ?? []) as Record<string, unknown>[]);
    const clients = new Map<string, { name: string; appointments: number; lastVisit: string | null; totalSpent: number }>();
    for (const appointment of appointments) { const id = String(appointment.customer_id); const current = clients.get(id) ?? { name: String((appointment.customer as { full_name?: string } | null)?.full_name ?? "Client"), appointments: 0, lastVisit: null, totalSpent: 0 }; current.appointments += 1; current.lastVisit ??= String(appointment.appointment_date); if (appointment.status === "completed" && appointment.payment_status === "paid") current.totalSpent += Number(appointment.total_amount); clients.set(id, current); }
    res.json({ clients: [...clients.values()] });
  } catch (error) { console.error(error); res.status(500).json({ error: "Unable to load clients" }); }
});

app.get("/api/staff/schedule", requireAuth, requireBusiness, requireStaff, async (_req, res) => {
  try {
    const [{ data: schedules, error: schedulesError }, { data: salon, error: salonError }] = await Promise.all([supabaseAdmin.from("staff_schedules").select("schedule_id, days_of_week, start_time, end_time").eq("business_id", businessId()).eq("staff_id", res.locals.staff.staff_id).order("days_of_week"), supabaseAdmin.from("salon_settings").select("opening_time, closing_time, weekly_hours").eq("business_id", businessId()).limit(1).maybeSingle()]);
    if (schedulesError || salonError) throw schedulesError ?? salonError;
    res.json({ schedules: schedules ?? [], salonHours: salon ?? null });
  } catch (error) { console.error(error); res.status(500).json({ error: "Unable to load your schedule" }); }
});

app.get("/api/staff/breaks", requireAuth, requireBusiness, requireStaff, async (req, res) => {
  const date = isDate(req.query.date) ? req.query.date : today();
  const query = supabaseAdmin.from("staff_breaks").select("break_id, break_date, start_time, end_time, note").eq("business_id", businessId()).eq("staff_id", res.locals.staff.staff_id).order("break_date").order("start_time").order("break_id");
  const offset=Number(req.query.offset??0)
  if(!Number.isSafeInteger(offset)||offset<0)return res.sendStatus(400)
  const {data,error}=await (req.query.history==="yes"?query.range(offset,offset+249):query.eq("break_date",date));
  if (error) return res.status(500).json({ error: "Unable to load breaks. Run 003_barber_workspace.sql first." });
  res.json({ breaks: data ?? [] });
});

app.post("/api/staff/breaks", requireAuth, requireBusiness, requireStaff, async (req, res) => {
  const { breakDate, startTime, endTime, note } = req.body ?? {};
  if (!isDate(breakDate) || !isTime(startTime) || !isTime(endTime) || startTime >= endTime || (note !== undefined && typeof note !== "string")) return res.status(400).json({ error: "Valid break date and times are required" });
  const { data, error } = await supabaseAdmin.from("staff_breaks").insert({ business_id: businessId(), staff_id: res.locals.staff.staff_id, break_date: breakDate, start_time: startTime, end_time: endTime, note: note?.trim() || null }).select().single();
  if (error) return res.status(500).json({ error: "Unable to save break" }); res.status(201).json({ break: data });
});

app.delete("/api/staff/breaks/:id", requireAuth, requireBusiness, requireStaff, async (req, res) => {
  const { data, error } = await supabaseAdmin.from("staff_breaks").delete().eq("business_id", businessId()).eq("break_id", req.params.id).eq("staff_id", res.locals.staff.staff_id).select("break_id").maybeSingle();
  if (error) return res.status(500).json({ error: "Unable to remove break" }); if (!data) return res.status(404).json({ error: "Break not found" }); res.json({ message: "Break removed" });
});

app.get("/api/staff/profile", requireAuth, requireBusiness, requireStaff, async (_req, res) => {
  const { data, error } = await supabaseAdmin.from("business_profiles").select("full_name, email, phone").eq("business_id", businessId()).eq("user_id", res.locals.user.id).maybeSingle();
  if (error || !data) return res.status(500).json({ error: "Unable to load profile" }); res.json({ profile: { ...data, specialty: res.locals.staff.specialty } });
});

app.patch("/api/staff/profile", requireAuth, requireBusiness, requireStaff, async (req, res) => {
  const { fullName, phone, specialty } = req.body ?? {}; if ([fullName, phone, specialty].some((x) => x !== undefined && typeof x !== "string")) return res.status(400).json({ error: "Invalid profile details" });
  const {bio,appointmentAlerts,scheduleAlerts}=req.body??{};
  if((fullName!==undefined && !fullName.trim()) || (bio!==undefined && (typeof bio!=="string"||bio.length>1500)) ||
    [appointmentAlerts,scheduleAlerts].some(v=>v!==undefined&&typeof v!=="boolean"))return res.status(400).json({error:"Invalid staff profile"});
  const details: Record<string, unknown> = {};
  if(bio!==undefined)details.portal_bio=bio.trim();
  if(appointmentAlerts!==undefined)details.appointment_alerts=appointmentAlerts;
  if(scheduleAlerts!==undefined)details.schedule_alerts=scheduleAlerts;
  if(specialty!==undefined)details.specialty=specialty.trim()||null;
  const userUpdate: Record<string, unknown> = {}; if (fullName !== undefined) userUpdate.full_name = fullName.trim(); if (phone !== undefined) userUpdate.phone = phone.trim() || null;
  if (Object.keys(userUpdate).length) { const { error } = await supabaseAdmin.from("users").update(userUpdate).eq("user_id", res.locals.user.id); if (error) return res.status(500).json({ error: "Unable to update profile" }); }
  if (Object.keys(details).length) { const { error } = await supabaseAdmin.from("staff").update(details).eq("user_id",res.locals.user.id).eq("business_id", businessId()).eq("staff_id", res.locals.staff.staff_id); if (error) return res.status(500).json({ error: "Unable to update specialty" }); }
  res.json({ message: "Profile updated" });
});

// Which status a staff member may move an appointment to, from its current status.
// (Cancelled, completed and no-show appointments can't be changed by staff.)
const staffNextStatuses: Record<string, string[]> = {
  pending: ["confirmed", "no_show"],
  confirmed: ["checked_in", "no_show"],
  checked_in: ["completed", "no_show"],
};

app.patch("/api/staff/appointments/:id", requireAuth, requireBusiness, requireStaff, async (req, res) => { const { status, paymentStatus } = req.body ?? {}; if ((status !== undefined && !["confirmed", "checked_in", "completed", "no_show"].includes(status)) || (paymentStatus !== undefined && !["paid", "unpaid"].includes(paymentStatus))) return res.status(400).json({ error: "This update is not allowed" }); const update: Record<string, unknown> = {}; if (status !== undefined) update.status = status; if (paymentStatus !== undefined) update.payment_status = paymentStatus; if (!Object.keys(update).length) return res.status(400).json({ error: "Provide an appointment change" }); const { data: previous, error: previousError } = await supabaseAdmin.from("appointments").select(appointmentFields).eq("business_id", businessId()).eq("appointment_id", req.params.id).eq("staff_id", res.locals.staff.staff_id).maybeSingle(); if (previousError) return res.status(500).json({ error: "Unable to load appointment" }); if (!previous) return res.status(404).json({ error: "Appointment not found" }); if (status !== undefined && !staffNextStatuses[String(previous.status)]?.includes(status)) return res.status(409).json({ error: `A ${String(previous.status).replace("_", " ")} appointment can't be changed to ${String(status).replace("_", " ")}. Refresh the page and try again.` }); const { data, error } = await supabaseAdmin.from("appointments").update(update).eq("business_id", businessId()).eq("appointment_id", req.params.id).eq("staff_id", res.locals.staff.staff_id).eq("status",previous.status).select(appointmentFields).maybeSingle(); if (error) return res.status(500).json({ error: "Unable to update appointment" }); if (!data) return res.status(404).json({ error: "Appointment not found" }); await writeAuditLog({ actorUserId: res.locals.user.id, action: "UPDATE_APPOINTMENT", entityType: "appointments", entityId: String(data.appointment_id), oldData: appointmentAuditData(previous as Record<string, unknown>), newData: appointmentAuditData(data as Record<string, unknown>) }); await trySyncAppointmentToGoogle(String(data.appointment_id)); res.json({ appointment: staffVisit((await decorate([data as Record<string, unknown>]))[0]!,res.locals.staff.show_tips) }); });

// GOOGLE CALENDAR OAUTH — per-customer connection.
// OAuth state is persisted in Supabase and consumed exactly once.
// Refresh tokens are encrypted at rest using AES-256-GCM.
const googleRedirectUri = process.env.GOOGLE_REDIRECT_URI ?? "http://localhost:5000/api/google/callback";
const clientOrigin = process.env.CLIENT_URL ?? "http://localhost:5173";
const oauthStateLifetimeMs = 10 * 60 * 1000;
const hashOAuthState = (state: string) => createHash("sha256").update(state).digest("hex");

function googleClient() {

  if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) {

    throw new Error("Google OAuth credentials are missing");

  }

  return new google.auth.OAuth2(process.env.GOOGLE_CLIENT_ID, process.env.GOOGLE_CLIENT_SECRET, googleRedirectUri);

}

function encryptionKey(): Buffer {

  const key = process.env.GOOGLE_TOKEN_ENCRYPTION_KEY;

  if (!key || !/^[0-9a-fA-F]{64}$/.test(key)) {

    throw new Error("GOOGLE_TOKEN_ENCRYPTION_KEY must be 64 hexadecimal characters (32 bytes)");

  }

  return Buffer.from(key, "hex");

}

function encryptToken(value: string): string {

  const iv = randomBytes(12);

  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);

  const encrypted = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);

  return ["v1", iv.toString("base64url"), cipher.getAuthTag().toString("base64url"), encrypted.toString("base64url")].join(".");

}

function decryptToken(value: string): string {

  const [version, iv, tag, ciphertext] = value.split(".");

  if (version !== "v1" || !iv || !tag || !ciphertext) throw new Error("Invalid encrypted Google token");

  const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), Buffer.from(iv, "base64url"));

  decipher.setAuthTag(Buffer.from(tag, "base64url"));

  return Buffer.concat([decipher.update(Buffer.from(ciphertext, "base64url")), decipher.final()]).toString("utf8");

}

app.post("/api/google/connect", requireAuth, requireCustomerBusiness, async (_req, res) => {
  try {
    const userId = String(res.locals.user.id);
    const state = randomBytes(32).toString("base64url") + "." + businessId();
    const stateHash = hashOAuthState(state);
    const expiresAt = new Date(Date.now() + oauthStateLifetimeMs).toISOString();
    const { error } = await supabaseAdmin.from("google_oauth_states").insert({
      state_hash: stateHash, user_id: userId, expires_at: expiresAt,
    });
    if (error) throw error;
    const url = googleClient().generateAuthUrl({
      access_type: "offline", prompt: "consent",
      scope: ["https://www.googleapis.com/auth/calendar.events", "https://www.googleapis.com/auth/userinfo.email"],
      state,
    });
    return res.json({ url });
  } catch (error) {
    console.error("Google connect");
    return res.status(500).json({ error: "Unable to start Google Calendar authorization" });
  }
});

app.get("/api/google/callback", async (req, res) => {
  const redirect = (result: string) => res.redirect(`${clientOrigin}/dashboard?google_calendar=${encodeURIComponent(result)}`);
  try {
    const state = typeof req.query.state === "string" ? req.query.state : "";
    const code = typeof req.query.code === "string" ? req.query.code : "";
    if (req.query.error) return redirect("denied");
    if (!state || !code) return redirect("missing_parameters");
    const tenant = state.split(".")[1];
    if (state.length !== 80 || state[43] !== "." || !uuid(tenant)) return redirect("invalid_state");
    const { data, error } = await supabaseAdmin.rpc("consume_google_oauth_state", {
      p_state_hash: hashOAuthState(state),
    });
    if (error) throw error;
    if (!Array.isArray(data) || data.length !== 1 || typeof data[0]?.user_id !== "string") {
      return redirect("invalid_or_expired_state");
    }
    const userId: string = data[0].user_id;
    // Atomic consumption verified the hash of the complete nonce and business ID.
    const { data: active } = await supabaseAdmin.from("businesses").select("business_id")
      .eq("business_id",tenant).eq("status","active").maybeSingle().throwOnError();
    if (!active) return redirect("inactive_business");
    const client = googleClient();
    const { tokens } = await client.getToken(code);
    client.setCredentials(tokens);
    const oauth2 = google.oauth2({ version: "v2", auth: client });
    const profile = await oauth2.userinfo.get();
    const { data: existing, error: existingError } = await supabaseAdmin
      .from("google_calendar_connections").select("refresh_token").eq("user_id", userId).maybeSingle();
    if (existingError) throw existingError;
    const refreshToken = tokens.refresh_token ? encryptToken(tokens.refresh_token) : existing?.refresh_token;
    if (!refreshToken) return redirect("no_refresh_token");
    const { error: saveError } = await supabaseAdmin.from("google_calendar_connections").upsert({
      user_id: userId, google_email: profile.data.email ?? null,
      refresh_token: refreshToken, updated_at: new Date().toISOString(),
    }, { onConflict: "user_id" });
    if (saveError) throw saveError;
    await inBusiness(tenant, () => syncExistingConfirmedAppointments(userId)).catch((syncError) =>
      console.error("Existing calendar bookings sync failed")
    );
    return redirect("connected");
  } catch (error) {
    console.error("Google callback");
    return redirect("failed");
  }
});

app.get("/api/google/status", requireAuth, async (_req, res) => {

  try {

    const { data, error } = await supabaseAdmin.from("google_calendar_connections")

      .select("id, google_email").eq("user_id", res.locals.user.id).maybeSingle();

    if (error) throw error;

    return res.json({ connected: Boolean(data), googleEmail: data?.google_email ?? null });

  } catch (error) {

    console.error("Google status");

    return res.status(500).json({ error: "Unable to check Google Calendar connection" });

  }

});

app.delete("/api/google/disconnect", requireAuth, requireCustomerBusiness, async (_req, res) => {

  try {

    const userId = String(res.locals.user.id);

    const { data, error } = await supabaseAdmin.from("google_calendar_connections")

      .select("refresh_token").eq("user_id", userId).maybeSingle();

    if (error) throw error;

    if (data?.refresh_token) {

      try { await googleClient().revokeToken(decryptToken(data.refresh_token)); }

      catch (revokeError) { console.warn("Google token revocation failed; removing local connection"); }

    }

    const { error: deleteError } = await supabaseAdmin.from("google_calendar_connections")

      .delete().eq("user_id", userId);

    if (deleteError) throw deleteError;

    const { error: clearEventsError } = await supabaseAdmin.from("appointments")

      .update({ google_calendar_event_id: null }).eq("business_id", businessId()).eq("customer_id", userId);

    if (clearEventsError) console.error("Unable to clear disconnected calendar event references:", clearEventsError);

    return res.json({ connected: false, message: "Google Calendar disconnected" });

  } catch (error) {

    console.error("Google disconnect");

    return res.status(500).json({ error: "Unable to disconnect Google Calendar" });

  }

});

// Reports and audit trail (admin only) — see routes/adminReports.ts
app.use("/api/admin", adminReportsRouter);
app.use("/api/admin", adminBusinessRouter);

// Customer cancels one of their own appointments (at least 2 hours before it starts)
app.patch("/api/customer/appointments/:id/cancel", requireAuth, requireCustomerBusiness, async (req, res) => {
  try {
    const customerId = res.locals.user.id;
    // The customer_id filter means customers can only ever touch their own bookings
    const { data: previous, error: loadError } = await supabaseAdmin.from("appointments").select(appointmentFields).eq("business_id", businessId())
      .eq("appointment_id", req.params.id).eq("customer_id", customerId).maybeSingle();
    if (loadError) throw loadError;
    if (!previous) return res.status(404).json({ error: "Appointment not found" });
    if (!["pending", "confirmed"].includes(String(previous.status)))
      return res.status(409).json({ error: "Only pending or confirmed appointments can be cancelled" });

    const startsAt = new Date(`${previous.appointment_date}T${previous.start_time}+03:00`); // Nairobi time
    if (startsAt.getTime() - Date.now() < 2 * 60 * 60 * 1000)
      return res.status(409).json({ error: "Appointments can only be cancelled at least 2 hours before they start. Please contact the salon." });

    const { data, error } = await supabaseAdmin.from("appointments").update({ status: "cancelled" }).eq("business_id", businessId())
      .eq("appointment_id", req.params.id).eq("customer_id", customerId).in("status", ["pending", "confirmed"])
      .select(appointmentFields).maybeSingle();
    if (error) throw error;
    if (!data) return res.status(409).json({ error: "This appointment can no longer be cancelled" });

    try {
      await writeAuditLog({ actorUserId: customerId, action: "CANCEL_APPOINTMENT", entityType: "appointments",
        entityId: String(data.appointment_id), oldData: appointmentAuditData(previous as Record<string, unknown>),
        newData: appointmentAuditData(data as Record<string, unknown>) });
    } catch (auditError) { console.error("Cancel audit failed:", auditError); }
    await trySyncAppointmentToGoogle(String(data.appointment_id));
    res.json({ appointment: (await decorate([data as Record<string, unknown>]))[0] });
  } catch (error) { console.error("Cancel booking:", error); res.status(500).json({ error: "Unable to cancel appointment" }); }
});

app.use(((error, _req, res, _next) => {
  const badRequest = error?.status === 400;
  res.status(badRequest ? 400 : 500).json({ error: badRequest ? "Invalid request" : "Request failed" });
}) as express.ErrorRequestHandler);

app.use((req, res) => {
  console.warn(`404 ${req.method} ${req.path}`);
  res.status(404).json({ success: false, message: "API endpoint not found." });
});

if (process.env.NODE_ENV !== "test") app.listen(PORT, () => console.log(`Bookify API running on http://localhost:${PORT}`));

//Helmet adds protective HTTP headers to every response from your server. They tell the browser to refuse things like having your site loaded inside another site’s frame (clickjacking) and guessing file types, and they hide the fact that the server runs Express. The rate limit under it caps each person at 300 API calls per 15 minutes, which slows brute-force attempts and spam bookings. In your presentation you can describe these as application-level security measures.
//Double bookings are prevented at the database level with an exclusion constraint, so even simultaneous requests can’t create overlaps.”
