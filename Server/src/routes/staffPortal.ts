import express, { type Response } from "express";
import { randomUUID } from "node:crypto";
import { supabaseAdmin as db } from "../config/supabaseAdmin.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { requireStaff } from "../middleware/requireStaff.js";
import { businessId, requireBusiness, uuid } from "../middleware/requireBusiness.js";

const router = express.Router();
const staff = [requireAuth, requireBusiness, requireStaff];
const scope = (res: Response) => ({ business_id: businessId(), staff_id: res.locals.staff.staff_id });
const bucket = () => db.storage.from("staff-portraits");

router.get("/portal", ...staff, async (_req, res) => {
  const { business_id } = scope(res);
  const [studio, links, person, notices] = await Promise.all([
    db
      .from("businesses")
      .select("timezone,currency,booking_website")
      .eq("business_id", business_id)
      .single()
      .throwOnError(),
    db.from("staff_services").select("service_id").match(scope(res)).throwOnError(),
    db
      .from("staff")
      .select("portal_bio,portal_photo,appointment_alerts,schedule_alerts")
      .match(scope(res))
      .single()
      .throwOnError(),
    db
      .from("staff_notices")
      .select("id,title,detail,created_at,kind,unread,appointment_id")
      .match(scope(res))
      .order("created_at", { ascending: false })
      .limit(100)
      .throwOnError(),
  ]);
  const { timezone, currency, booking_website: site } = studio.data;
  const { portal_photo, ...settings } = person.data;
  const image = portal_photo
    ? (await bucket().createSignedUrl(portal_photo, 3600)).data?.signedUrl
    : null;
  // The public booking rules allow the whole catalogue when no assignments exist.
  const catalogue = db
    .from("services")
    .select("service_id,service_name,price,duration_minutes")
    .eq("business_id", business_id)
    .order("service_name");
  if (links.data.length)
    catalogue.in(
      "service_id",
      links.data.map((l) => l.service_id),
    );
  const { data } = await catalogue.throwOnError();
  res.json({
    showTips: res.locals.staff.show_tips,
    timezone,
    currency,
    settings,
    image,
    notices: notices.data,
    services: data.map((s) => ({
      id: s.service_id,
      name: s.service_name,
      duration: s.duration_minutes,
      price: Number(s.price),
      description: site?.["service-" + s.service_id] ?? "",
      online: site?.["disabled-" + s.service_id] !== "yes",
    })),
  });
});

router.get("/visits", ...staff, async (req, res) => {
  const offset = Number(req.query.offset ?? 0);
  if (!Number.isSafeInteger(offset) || offset < 0) return res.sendStatus(400);
  const { data } = await db
    .from("staff_visits")
    .select(
      "appointment_id,appointment_date,start_time,end_time,status,notes,payment_status,tip_amount,customer_id,service_id,full_name,service_name",
    )
    .match(scope(res))
    .order("appointment_date", { ascending: false })
    .order("appointment_id")
    .range(offset, offset + 249)
    .throwOnError();
  res.json({
    visits: res.locals.staff.show_tips ? data : data.map((v) => ({ ...v, tip_amount: undefined })),
  });
});

router.patch("/notifications", ...staff, async (req, res) => {
  const { id, all } = req.body ?? {};
  if (!uuid(id) && all !== true) return res.sendStatus(400);
  const query = db.from("staff_notices").update({ unread: false }).match(scope(res)).eq("unread", true);
  if (all !== true) query.eq("id", id);
  await query.throwOnError();
  res.json({ ok: true });
});

router.post(
  "/profile/photo",
  ...staff,
  express.raw({ type: ["image/png", "image/jpeg", "image/webp"], limit: 3000000 }),
  async (req, res) => {
    const file = req.body;
    if (!Buffer.isBuffer(file)) return res.sendStatus(415);
    const mime =
      file.subarray(0, 8).toString("hex") === "89504e470d0a1a0a"
        ? "image/png"
        : file.subarray(0, 3).toString("hex") === "ffd8ff"
          ? "image/jpeg"
          : file.toString("ascii", 0, 4) === "RIFF" && file.toString("ascii", 8, 12) === "WEBP"
            ? "image/webp"
            : null;
    if (!mime || mime !== req.get("Content-Type"))
      return res.status(400).json({ error: "Invalid photo" });
    const path = [businessId(), scope(res).staff_id, randomUUID()].join("/");
    const { data: old } = await db
      .from("staff")
      .select("portal_photo")
      .match(scope(res))
      .single()
      .throwOnError();
    const { error } = await bucket().upload(path, file, { contentType: mime });
    if (error) return res.status(502).json({ error: "Photo upload failed" });
    const saved = await db
      .from("staff")
      .update({ portal_photo: path })
      .match(scope(res))
      .eq("user_id", res.locals.user.id)
      .select("staff_id")
      .single();
    if (saved.error) {
      await bucket().remove([path]);
      return res.sendStatus(500);
    }
    if (old.portal_photo) await bucket().remove([old.portal_photo]);
    res.json({ ok: true });
  },
);
export default router;
