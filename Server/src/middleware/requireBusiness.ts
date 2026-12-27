import { AsyncLocalStorage } from "node:async_hooks";
import { validSlug } from "../services/business.js";
import type { RequestHandler } from "express";
import { supabaseAdmin as db } from "../config/supabaseAdmin.js";

export type BusinessRole = "owner" | "admin" | "staff";
export function uuid(value: unknown): value is string {
  return typeof value === "string" && /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(value);
}

export const requireBusiness: RequestHandler = async (req, res, next) => {
  const id = req.params.businessId ?? req.get("X-Business-Id");
  if (!res.locals.user) return res.sendStatus(401);
  if (!uuid(id)) return res.status(400).json({ error: "Invalid business ID" });
  const { data, error } = await db.from("business_members")
    .select("role,businesses!inner(business_id,status)")
    .eq("business_id", id).eq("user_id", res.locals.user.id)
    .eq("status", "active").eq("businesses.status", "active")
    .in("role", ["owner", "admin", "staff"]).maybeSingle();
  if (error) return res.status(503).json({ error: "Membership verification unavailable" });
  if (!data) return res.status(403).json({ error: "Active membership required" });
  res.locals.business = { id, role: data.role };
  inBusiness(id, next);
};

export function requireBusinessRole(...roles: BusinessRole[]): RequestHandler {
  return (_req, res, next) => {
    if (!roles.includes(res.locals.business?.role)) {
      return res.status(403).json({ error: "Insufficient business permissions" });
    }
    next();
  };
}

const scope = new AsyncLocalStorage<string>();

// Keep the validated tenant through nested helpers, including calendar and audit writes.
export function inBusiness<T>(id: string, action: () => T): T {
  if (!uuid(id)) throw Error("Invalid tenant scope");
  return scope.run(id, action);
}

export function businessId(): string {
  const id = scope.getStore();
  if (!id) throw Error("Missing authorized business");
  return id;
}

// Customer access grants only the public catalogue and the caller's own bookings.
export const requireCustomerBusiness: RequestHandler = async (req, res, next) => {
  if (!res.locals.user) return res.sendStatus(401);
  const slug = req.get("X-Business-Slug");
  if (!validSlug(slug)) return res.status(400).json({ error: "Open a business booking link" });
  const { data, error } = await db.from("businesses").select("business_id")
    .eq("slug",slug).eq("status","active").maybeSingle();
  if (error) return res.sendStatus(503);
  if (!data) return res.sendStatus(404);
  inBusiness(data.business_id, next);
};
