import { api } from "./api";

export type Membership = {
  business_id: string;
  businesses: { business_name: string; slug: string; logo_url: string | null; status: string };
  role: "owner" | "admin" | "staff";
  staff_type: string | null;
  status: string;
};

export async function memberships() {
  const result = await api<{ memberships: Membership[] }>("/businesses/me");
  return result.memberships.filter(m => m.status === "active" && m.businesses?.status === "active" &&
    (m.role !== "staff" || m.staff_type));
}

export function managesBusiness(m: Membership) {
  return m.role === "owner" || m.role === "admin";
}

// Managers can also work appointments when they have an active staff record.
export function hasStaffAccess(m: Membership) {
  return Boolean(m.staff_type) && (m.role === "staff" || managesBusiness(m));
}

export function destination(m: Membership) {
  if (m.role !== "staff") return "/admin/dashboard";
  return "/staff/dashboard";
}
