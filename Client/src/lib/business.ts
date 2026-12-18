import { api } from "./api";

export type Membership = {
  business_id: string;
  businesses: { business_name: string; status: string };
  role: "owner" | "admin" | "staff";
  staff_type: string | null;
  status: string;
};

export async function memberships() {
  const result = await api<{ memberships: Membership[] }>("/businesses/me");
  return result.memberships.filter(m => m.status === "active" && m.businesses?.status === "active" &&
    (m.role !== "staff" || m.staff_type));
}

export function destination(m: Membership) {
  if (m.role !== "staff") return "/admin/dashboard";
  return m.staff_type === "barber" ? "/staff/barber" : "/staff/dashboard";
}
