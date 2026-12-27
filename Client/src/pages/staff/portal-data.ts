import { createContext, useContext } from "react";
import { api } from "../../lib/api";

export const dateAt = (d: string) => new Date(d + "T12:00:00Z");
export const shiftDay = (d: string, n: number) =>
  new Date(+dateAt(d) + 86400000 * n).toISOString().slice(0, 10);
export const weekStart = (date: string) => shiftDay(date, -((dateAt(date).getUTCDay() + 6) % 7));
export const formatDay = (
  date: string,
  options: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" },
) => dateAt(date).toLocaleDateString("en-GB", { ...options, timeZone: "UTC" });
export const cash = (amount: number) =>
  `KES ${amount.toLocaleString("en-KE", { maximumFractionDigits: 2 })}`;
export const mins = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
export const asTime = (minute: number) =>
  `${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`;
export const showTime = (time: string) =>
  `${Number(time.slice(0, 2)) % 12 || 12}:${time.slice(3)} ${
    Number(time.slice(0, 2)) < 12 ? "AM" : "PM"
  }`;

export const statuses = {
  pending: "Pending",
  confirmed: "Confirmed",
  checked_in: "Arrived",
  completed: "Completed",
  cancelled: "Cancelled",
  no_show: "No-show",
} as const;
export type Status = (typeof statuses)[keyof typeof statuses];
export type Appointment = {
  id: string;
  date: string;
  time: string;
  end: string;
  duration: number;
  customer: string;
  service: string;
  status: Status;
  paid: boolean;
  tip: number;
  notes: string | null;
};
export type Notice = {
  id: string;
  title: string;
  detail: string;
  date: string;
  type: string;
  unread: boolean;
  link?: string;
  page?: string;
};
type Visit = {
  appointment_id: string;
  appointment_date: string;
  start_time: string;
  end_time: string;
  customer_id: string;
  service_id: string;
  status: keyof typeof statuses;
  payment_status: string;
  tip_amount: number | null;
  notes: string | null;
  full_name: string | null;
  service_name: string | null;
};
type Service = {
  id: string;
  name: string;
  duration: number;
  price: number;
  description: string;
  online: boolean;
};
type Portal = {
  showTips: boolean;
  timezone: string;
  currency: string;
  image?: string;
  settings: { portal_bio: string | null; appointment_alerts: boolean; schedule_alerts: boolean };
  services: Service[];
  notices: {
    id: string;
    title: string;
    detail: string;
    kind: string;
    created_at: string;
    unread: boolean;
    appointment_id: string | null;
  }[];
};
type Period = { start_time: string; end_time: string };
type Schedule = {
  schedules: (Period & { days_of_week: number })[];
  salonHours: {
    opening_time: string;
    closing_time: string;
    weekly_hours?: Record<string, { start: string; end: string; open: boolean }>;
  } | null;
};
type Break = Period & { break_id: string; break_date: string; note: string | null };
type ProfileResponse = {
  profile: { full_name: string; email: string; phone: string | null; specialty: string | null };
};
export const done = (a: Appointment) => a.status === "Completed";
export const active = (a: Appointment) => !["Completed", "Cancelled", "No-show"].includes(a.status);
export const ordered = (a: Appointment, b: Appointment) =>
  (a.date + a.time).localeCompare(b.date + b.time);
export const earnings = (a: Appointment) => (a.paid && done(a) ? a.tip : 0);

async function pages<T>(url: string, key: string) {
  const rows: T[] = [];
  for (;;) {
    const result = await api<Record<string, T[]>>(url + "offset=" + rows.length);
    const batch = result[key];
    rows.push(...batch);
    if (batch.length < 250) return rows;
  }
}

export async function loadPortal() {
  const [portal, visits, { profile }, schedule, breaks] = await Promise.all([
    api<Portal>("/staff/portal"),
    pages<Visit>("/staff/visits?", "visits"),
    api<ProfileResponse>("/staff/profile"),
    api<Schedule>("/staff/schedule"),
    pages<Break>("/staff/breaks?history=yes&", "breaks"),
  ]);
  const customers: Record<string, { name: string }> = {};
  const services: Record<string, { name: string }> = {};
  const appointments: Appointment[] = visits.map((v) => {
    customers[v.customer_id] = { name: v.full_name || "Customer" };
    services[v.service_id] = { name: v.service_name || "Service" };
    const time = v.start_time.slice(0, 5),
      end = v.end_time.slice(0, 5);
    return {
      id: v.appointment_id,
      date: v.appointment_date,
      time,
      end,
      duration: mins(end) - mins(time),
      customer: v.customer_id,
      service: v.service_id,
      status: statuses[v.status],
      paid: v.payment_status === "paid",
      tip: Number(v.tip_amount ?? 0),
      notes: v.notes,
    };
  });
  const zone = portal.timezone;
  const day = new Intl.DateTimeFormat("sv-SE", { timeZone: zone });
  const clock = new Intl.DateTimeFormat("en-GB", { timeZone: zone, hour: "2-digit", minute: "2-digit" });
  const notices: Notice[] = portal.notices.map((n) => ({
    id: n.id,
    title: n.title,
    detail: n.detail,
    date: day.format(new Date(n.created_at)),
    type: n.kind,
    unread: n.unread,
    link: n.appointment_id ?? undefined,
    page: n.kind === "Schedule" ? "My Availability" : undefined,
  }));
  const hours = (d: string) => {
    const salon = schedule.salonHours;
    const dow = dateAt(d).getUTCDay();
    const rule = salon?.weekly_hours?.[formatDay(d, { weekday: "long" })];
    if (!salon || rule?.open === false) return [];
    const start = mins((rule?.start ?? salon.opening_time).slice(0, 5)),
      end = mins((rule?.end ?? salon.closing_time).slice(0, 5));
    if (!schedule.schedules.length) return [[start, end]];
    return schedule.schedules
      .filter((s) => s.days_of_week === dow)
      .map((s) => [
        Math.max(start, mins(s.start_time.slice(0, 5))),
        Math.min(end, mins(s.end_time.slice(0, 5))),
      ])
      .filter(([a, b]) => a < b)
      .sort(([a], [b]) => a - b);
  };
  const hoursText = (d: string) =>
    hours(d)
      .map(([a, b]) => asTime(a) + " – " + asTime(b))
      .join(", ") || "Unavailable";
  return {
    showTips: portal.showTips,
    appointments,
    customers,
    services,
    assigned: portal.services,
    notices,
    zone,
    breaks,
    hours,
    hoursText,
    day,
    clock,
    profile: {
      name: profile.full_name || "",
      email: profile.email || "",
      phone: profile.phone ?? "",
      skills: profile.specialty ?? "",
      bio: portal.settings.portal_bio ?? "",
      image: portal.image || "",
      appointmentAlerts: portal.settings.appointment_alerts,
      scheduleAlerts: portal.settings.schedule_alerts,
    },
  };
}
export type Workspace = Awaited<ReturnType<typeof loadPortal>>;
export const PortalContext = createContext<
  (Workspace & { today: string; now: string; BUSINESS: string; role: string }) | null
>(null);
export const usePortal = () => useContext(PortalContext)!;
