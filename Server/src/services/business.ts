const limits = { business_name: 120, business_type: 40, slug: 64, address: 250,
  county: 80, phone: 25, email: 254 };
export const validSlug = (s: unknown): s is string =>
  typeof s === "string" && s.length <= 64 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s);

export function businessInput(body: unknown, register: boolean) {
  if (!body || typeof body !== "object" || Array.isArray(body)) return null;
  const fields: Record<string,string> = {};
  for (const [key, value] of Object.entries(body)) {
    if (!Object.hasOwn(limits, key) || typeof value !== "string" ||
        !value.trim() || value.length > limits[key as keyof typeof limits]) return null;
    fields[key] = value.trim();
  }
  if (!Object.keys(fields).length || (register &&
      (!fields.business_name || !fields.slug || !fields.business_type))) return null;
  if (fields.slug && !validSlug(fields.slug)) return null;
  if (fields.business_type && !["salon","barbershop","beauty_spa","spa","other"].includes(fields.business_type)) return null;
  if (fields.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.email)) return null;
  if (fields.phone && !/^\+?[\d ()-]{7,24}$/.test(fields.phone)) return null;
  return fields;
}

type Interval = { start_time: string; end_time: string };
type Shift = Interval & { days_of_week: number };
const minutes = (clock: string) => Number(clock.slice(0,2))*60 + Number(clock.slice(3,5));
export function slotsFor(date: string, duration: number, open: string, close: string,
  shifts: Shift[], busy: Interval[], now = new Date()) {
  const local = new Date(now.getTime() + 3 * 3600000).toISOString(); // Nairobi UTC+3
  const day = new Date(date).getUTCDay();
  const slots: string[] = [];
  if (!Number.isInteger(duration) || duration < 5 || date < local.slice(0,10)) return slots;
  for (let start = minutes(open); start + duration <= minutes(close); start += 30) {
    const end = start + duration;
    if (date === local.slice(0,10) && start <= minutes(local.slice(11))) continue;
    if (shifts.length && !shifts.some(s => s.days_of_week === day &&
        start >= minutes(s.start_time) && end <= minutes(s.end_time))) continue;
    if (busy.some(b => start < minutes(b.end_time) && end > minutes(b.start_time))) continue;
    slots.push(String(Math.floor(start/60)).padStart(2,"0") + ":" + String(start%60).padStart(2,"0"));
  }
  return slots;
}
