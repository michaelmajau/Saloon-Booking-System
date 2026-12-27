import { useState, type ReactNode } from "react";
import { PhoneVerification } from "./PhoneVerification";
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  Clock3,
  Mail,
  Plus,
  Scissors,
  ShieldCheck,
  TrendingUp,
  UsersRound,
  Wallet,
} from "lucide-react";
import {
  active,
  cash,
  done,
  earnings,
  formatDay,
  ordered,
  shiftDay,
  showTime,
  usePortal,
  weekStart,
  type Appointment,
  type Notice,
} from "./portal-data";
import {
  AppointmentRows,
  Avatar,
  Badge,
  Button,
  Chart,
  Dialog,
  Empty,
  field,
  Heading,
  panel,
  SearchBox,
  Section,
  Stat,
  Tabs,
} from "./portal-ui";

function Table({ headers, children }: { headers: string[]; children: ReactNode }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full whitespace-nowrap text-left">
        <thead className="border-y border-[#e9e3dc] bg-[#faf8f4] text-[#645b57]">
          <tr>
            {headers.map((h) => (
              <th scope="col" className="px-4 py-3 font-bold first:pl-5" key={h}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-[#e9e3dc] [&_td]:px-4 [&_td]:py-2.5 [&_td:first-child]:pl-5">
          {children}
        </tbody>
      </table>
    </div>
  );
}
export function Appointments({
  appointments,
  open,
}: {
  appointments: Appointment[];
  open: (id: string) => void;
}) {
  const { today, now, customers, services } = usePortal();
  const [date, setDate] = useState("");
  const [filter, setFilter] = useState("All appointments");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const upcoming = (a: Appointment) =>
    a.date + a.end > today + now && ["Confirmed", "Pending", "Arrived"].includes(a.status);
  const rows = appointments
    .filter(
      (a) =>
        (!date || a.date === date) &&
        (filter === "All appointments" ||
          (filter === "Today"
            ? a.date === today
            : filter === "Upcoming"
              ? upcoming(a)
              : a.status === filter)) &&
        `${customers[a.customer].name} ${services[a.service].name} ${a.status}`
          .toLowerCase()
          .includes(query.trim().toLowerCase()),
    )
    .sort(filter === "Upcoming" || filter === "Today" ? ordered : (a, b) => ordered(b, a));
  const stats = [
    ["Upcoming", appointments.filter(upcoming).length],
    ["Arrived", appointments.filter((a) => a.status === "Arrived").length],
    ["Completed", appointments.filter(done).length],
    ["Cancelled", appointments.filter((a) => a.status === "Cancelled").length],
  ] as const;
  const visiblePage = Math.min(page, Math.max(0, Math.ceil(rows.length / 8) - 1));
  return (
    <>
      <Heading title="My Appointments" detail="Search and manage the bookings assigned to you." />
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {stats.map(([label, value]) => (
          <Stat
            key={label}
            label={label}
            value={value}
            detail="Your appointments"
            icon={<CalendarDays size={17} />}
          />
        ))}
      </div>
      <Section
        title="Appointment list"
        detail={`${rows.length} matching ${rows.length === 1 ? "appointment" : "appointments"}`}
        action={
          <SearchBox
            value={query}
            onChange={(v) => {
              setQuery(v);
              setPage(0);
            }}
            placeholder="Search appointments"
          />
        }
      >
        <div className="px-5 pb-4">
          <input
            type="date"
            aria-label="Appointment date"
            className={field + " mb-2 max-w-52"}
            value={date}
            onChange={(e) => {
              setDate(e.target.value);
              setPage(0);
            }}
          />
          <Button variant="ghost" onClick={() => setDate("")}>
            Clear date
          </Button>
          <Tabs
            label="Appointment filters"
            values={[
              "All appointments",
              "Today",
              "Upcoming",
              "Pending",
              "Confirmed",
              "Arrived",
              "No-show",
              "Completed",
              "Cancelled",
            ]}
            value={filter}
            onChange={(v) => {
              setFilter(v);
              setPage(0);
            }}
          />
        </div>
        {rows.length ? (
          <Table
            headers={["Customer", "Service", "Date", "Time", "Duration", "Status", "Payment", "Actions"]}
          >
            {rows.slice(visiblePage * 8, visiblePage * 8 + 8).map((a) => (
              <tr key={a.id} className="hover:bg-[#f8f6f0]">
                <td>
                  <button
                    onClick={() => open(a.id)}
                    className="flex min-h-11 items-center gap-2 font-bold text-[#70243c]"
                  >
                    <Avatar customer={a.customer} />
                    {customers[a.customer].name}
                  </button>
                </td>
                <td>{services[a.service].name}</td>
                <td>{formatDay(a.date)}</td>
                <td>{showTime(a.time)}</td>
                <td>{a.duration} min</td>
                <td>
                  <Badge>{a.status}</Badge>
                </td>
                <td>
                  <Badge>{a.paid ? "Paid" : "Unpaid"}</Badge>
                </td>
                <td>
                  <Button variant="ghost" onClick={() => open(a.id)}>
                    View <ChevronRight size={15} />
                  </Button>
                </td>
              </tr>
            ))}
          </Table>
        ) : (
          <Empty title="No matching appointments" detail="Try another date, status or search term." />
        )}
        <div className="flex flex-wrap items-center justify-between gap-2 p-4 text-[#645b57]">
          <span>
            {rows.length
              ? `${visiblePage * 8 + 1}–${Math.min(rows.length, visiblePage * 8 + 8)} of ${rows.length}`
              : "0 appointments"}
          </span>
          <div className="flex gap-2">
            <Button disabled={!visiblePage} onClick={() => setPage(visiblePage - 1)}>
              Previous
            </Button>
            <Button
              disabled={(visiblePage + 1) * 8 >= rows.length}
              onClick={() => setPage(visiblePage + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      </Section>
    </>
  );
}
export function CustomerDirectory({
  appointments,
  open,
}: {
  appointments: Appointment[];
  open: (id: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("All customers");
  const [view, setView] = useState<string | null>(null);
  const { customers, today, now, services } = usePortal();
  const data = Object.entries(customers).map(([index, c]) => {
    const rows = appointments.filter((a) => a.customer === index);
    const previous = rows.filter(done).sort((a, b) => ordered(b, a));
    const upcoming = rows.filter((a) => active(a) && a.date + a.end > today + now).sort(ordered);
    return {
      ...c,
      index,
      rows,
      previous,
      upcoming,
      preference: [...new Set(previous.map((a) => services[a.service].name))].join(", ") || "—",
    };
  });
  const visible = data.filter(
    (c) =>
      c.rows.length &&
      `${c.name} ${c.preference}`.toLowerCase().includes(query.toLowerCase()) &&
      (filter === "All customers" ||
        (filter === "Recent"
          ? c.previous[0]?.date >= shiftDay(today, -7)
          : filter === "Returning"
            ? c.previous.length > 1
            : c.upcoming.length)),
  );
  const selected = view === null ? undefined : data.find((c) => c.index === view);
  return (
    <>
      <Heading
        title="My Customers"
        detail="A directory of clients you've served or are scheduled to see."
      />
      <Section
        title="Customer directory"
        detail={`${visible.length} customers in your workspace`}
        action={<SearchBox value={query} onChange={setQuery} placeholder="Search customers" />}
      >
        <div className="px-5 pb-4">
          <Tabs
            values={["All customers", "Recent", "Returning", "Upcoming"]}
            value={filter}
            onChange={setFilter}
            label="Customer filters"
          />
        </div>
        {visible.length ? (
          <Table
            headers={[
              "Customer",
              "Last appointment",
              "Previous services",
              "Completed visits",
              "Actions",
            ]}
          >
            {visible.map((c) => (
              <tr key={c.index} className="hover:bg-[#f8f6f0]">
                <td>
                  <button
                    onClick={() => setView(c.index)}
                    className="flex min-h-11 items-center gap-2 font-bold text-[#70243c]"
                  >
                    <Avatar customer={c.index} />
                    {c.name}
                  </button>
                </td>
                <td>{c.previous[0] ? formatDay(c.previous[0].date) : "No prior visit"}</td>
                <td>{c.preference}</td>
                <td>{c.previous.length}</td>
                <td>
                  <Button variant="ghost" onClick={() => setView(c.index)}>
                    View profile <ChevronRight size={15} />
                  </Button>
                </td>
              </tr>
            ))}
          </Table>
        ) : (
          <Empty title="No matching customers" />
        )}
      </Section>
      {selected && (
        <Dialog title="Customer profile" drawer onClose={() => setView(null)}>
          <div className="grid gap-5">
            <div className="flex items-center gap-3">
              <Avatar customer={selected.index} size="size-12" />
              <div>
                <h3 className="text-lg font-bold">{selected.name}</h3>
                <p className="text-[#645b57]">{selected.previous.length} completed visits with you</p>
              </div>
            </div>
            <div className={`${panel} grid gap-2 bg-[#f8f6f0] p-4`}>
              <strong>Previous services</strong>
              <p className="text-[#645b57]">{selected.preference}</p>
            </div>
            <Section title="Upcoming visits">
              <AppointmentRows
                items={selected.upcoming}
                open={(id) => {
                  setView(null);
                  open(id);
                }}
              />
            </Section>
            <Section title="Visit history">
              <AppointmentRows
                items={selected.previous}
                open={(id) => {
                  setView(null);
                  open(id);
                }}
              />
            </Section>
          </div>
        </Dialog>
      )}
    </>
  );
}
export function ServiceDirectory({ appointments }: { appointments: Appointment[] }) {
  const { assigned } = usePortal();
  const [query, setQuery] = useState("");
  const visible = assigned.filter((s) =>
    (s.name + " " + s.description).toLowerCase().includes(query.trim().toLowerCase()),
  );
  return (
    <>
      <Heading title="My Services" detail="Your assigned services and current studio pricing.">
        <SearchBox value={query} onChange={setQuery} placeholder="Search services" />
      </Heading>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {visible.map((s) => (
          <article key={s.id} className={`${panel} p-5`}>
            <div className="flex justify-between gap-2">
              <span className="grid size-11 place-items-center rounded-xl bg-[#f6edf0] text-[#70243c]">
                <Scissors size={20} />
              </span>
              <Badge>{s.online ? "Online booking" : "Offline"}</Badge>
            </div>
            <h2 className="mt-1 font-[family-name:var(--staff-display)] text-[22px] font-semibold">
              {s.name}
            </h2>
            <p className="mt-2 min-h-12 text-[#645b57]">{s.description}</p>
            <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#e9e3dc] pt-4">
              <span className="inline-flex items-center gap-2 text-[#645b57]">
                <Clock3 size={15} />
                {s.duration} min
              </span>
              <strong>{cash(s.price)}</strong>
            </div>
            <p className="mt-3 text-[#645b57]">
              {appointments.filter((a) => a.service === s.id && done(a)).length} completed appointments
            </p>
          </article>
        ))}
      </div>
      {!visible.length && (
        <div className={panel}>
          <Empty title="No matching services" />
        </div>
      )}
    </>
  );
}
export function Availability({ mutate }: { mutate: Mutation }) {
  const { today, hoursText, zone, breaks } = usePortal();
  const [date, setDate] = useState(today);
  const [modal, setModal] = useState(false);
  const week = weekStart(date);
  const days = Array.from({ length: 7 }, (_, i) => shiftDay(week, i));
  return (
    <>
      <Heading
        title="My Availability"
        detail={zone + " · Time-off requests are unavailable. Contact your manager for leave."}
      >
        <Button variant="primary" onClick={() => setModal(true)}>
          <Plus size={16} />
          Add break
        </Button>
      </Heading>
      <Section
        title="Weekly working hours"
        detail="Business opening hours apply when no individual shifts are assigned."
        action={
          <input
            aria-label="Week containing"
            type="date"
            className={field}
            value={date}
            onChange={(e) => e.target.value && setDate(e.target.value)}
          />
        }
      >
        <Table headers={["Day", "Hours", "Breaks"]}>
          {days.map((d) => (
            <tr key={d}>
              <td>{formatDay(d, { weekday: "long", day: "numeric", month: "short" })}</td>
              <td>{hoursText(d)}</td>
              <td>
                {breaks
                  .filter((b) => b.break_date === d)
                  .map((b) => (
                    <div key={b.break_id}>
                      {b.start_time.slice(0, 5)} – {b.end_time.slice(0, 5)} {b.note}{" "}
                      {d >= today && (
                        <Button
                          variant="ghost"
                          onClick={() => {
                            if (window.confirm("Remove this break?"))
                              void mutate("/staff/breaks/" + b.break_id, "DELETE");
                          }}
                        >
                          Remove
                        </Button>
                      )}
                    </div>
                  ))}
              </td>
            </tr>
          ))}
        </Table>
      </Section>
      {modal && (
        <Dialog title="Add break" onClose={() => setModal(false)}>
          <form
            className="grid gap-3"
            onSubmit={async (e) => {
              e.preventDefault();
              const fields = Object.fromEntries(new FormData(e.currentTarget));
              if (await mutate("/staff/breaks", "POST", fields)) {
                setDate(String(fields.breakDate));
                setModal(false);
              }
            }}
          >
            <label>
              Date
              <input
                required
                type="date"
                min={today}
                defaultValue={date < today ? today : date}
                name="breakDate"
                className={field}
              />
            </label>
            <label>
              From
              <input required type="time" name="startTime" className={field} />
            </label>
            <label>
              To
              <input required type="time" name="endTime" className={field} />
            </label>
            <label>
              Note
              <input name="note" className={field} />
            </label>
            <Button type="submit" variant="primary">
              Save break
            </Button>
          </form>
        </Dialog>
      )}
    </>
  );
}
export type Mutation = (path: string, method: string, body?: unknown) => Promise<boolean>;
export function Analytics({ money, appointments }: { money: boolean; appointments: Appointment[] }) {
  const { today, services, showTips } = usePortal();
  const [range, setRange] = useState("This week");
  const [from, setFrom] = useState(shiftDay(today, -6));
  const [to, setTo] = useState(today);
  if (money && !showTips)
    return (
      <>
        <Heading title="My Earnings" detail="Personal tips and payouts" />
        <Section title="Earnings unavailable">
          <Empty
            title="Tip visibility is off"
            detail="Your business owner controls access to tips. Commission and payout tracking are unavailable."
          />
        </Section>
      </>
    );
  const start =
    range === "Today"
      ? today
      : range === "This week"
        ? weekStart(today)
        : range === "This month"
          ? `${today.slice(0, 7)}-01`
          : from;
  const end = range === "Custom" ? to : today;
  const forRange = (a: Appointment) => a.date >= start && a.date <= end;
  const all = appointments.filter(forRange);
  const completed = all.filter(done);
  const totalPay = (d: string) =>
    appointments
      .filter((a) => done(a) && a.date >= d && a.date <= today)
      .reduce((s, a) => s + earnings(a), 0);
  const duration = completed.reduce((s, a) => s + a.duration, 0);
  const count = Math.max(0, Math.round((Date.parse(end) - Date.parse(start)) / 86400000) + 1);
  const buckets = Math.min(7, count);
  const retention = (rows: Appointment[]) =>
    new Set(
      rows
        .filter((a) =>
          appointments.some((p) => p.customer === a.customer && done(p) && ordered(p, a) < 0),
        )
        .map((a) => a.customer),
    ).size;
  const data = (offset: number, kind: "money" | "count" | "retention") =>
    Array.from({ length: buckets }, (_, i) => {
      const first = shiftDay(start, Math.floor((i * count) / buckets) + offset),
        last = shiftDay(start, Math.floor(((i + 1) * count) / buckets) - 1 + offset);
      const rows = appointments.filter((a) => a.date >= first && a.date <= last && done(a));
      return {
        label: formatDay(first, { day: "numeric", month: "short" }),
        value:
          kind === "money"
            ? rows.reduce((s, a) => s + earnings(a), 0)
            : kind === "retention"
              ? retention(rows)
              : rows.length,
      };
    });
  const hours = duration / 60;
  const kind = money ? "money" : "count";
  const topServices = Object.entries(services)
    .map(([id, s]) => ({ id, label: s.name, value: completed.filter((a) => a.service === id).length }))
    .filter((v) => v.value)
    .sort((a, b) => b.value - a.value);
  return (
    <>
      <Heading
        title={money ? "My Earnings" : "My Performance"}
        detail={
          money
            ? "Only tips from completed, paid appointments are shown. Commission and payout tracking are unavailable."
            : "Track your own appointment activity, returning customers and working hours."
        }
      />
      <div className="flex flex-wrap items-center gap-3">
        <Tabs
          values={["Today", "This week", "This month", "Custom"]}
          value={range}
          onChange={setRange}
          label="Analytics period"
        />
        {range === "Custom" && (
          <div className="flex flex-wrap gap-2">
            <label className="flex items-center gap-2">
              From
              <input
                type="date"
                value={from}
                max={to}
                onChange={(e) => e.target.value && setFrom(e.target.value)}
                className={`${field} w-auto`}
              />
            </label>
            <label className="flex items-center gap-2">
              To
              <input
                type="date"
                value={to}
                min={from}
                max={today}
                onChange={(e) => e.target.value && setTo(e.target.value)}
                className={`${field} w-auto`}
              />
            </label>
          </div>
        )}
      </div>
      {money ? (
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-5">
          <Stat
            label="Today"
            value={cash(totalPay(today))}
            detail="Paid tips"
            icon={<Wallet size={17} />}
          />
          <Stat
            label="This week"
            value={cash(totalPay(weekStart(today)))}
            detail="Paid tips"
            icon={<Wallet size={17} />}
          />
          <Stat
            label="This month"
            value={cash(totalPay(`${today.slice(0, 7)}-01`))}
            detail="Paid tips"
            icon={<Wallet size={17} />}
          />
          <Stat
            label="Tips received"
            value={cash(completed.filter((a) => a.paid).reduce((s, a) => s + a.tip, 0))}
            detail="Selected period"
            icon={<CheckCircle2 size={17} />}
          />
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-5">
          <Stat
            label="Completed appointments"
            value={completed.length}
            detail="Selected period"
            icon={<CheckCircle2 size={17} />}
          />
          <Stat
            label="Completion rate"
            value={all.length ? `${Math.round((completed.length / all.length) * 100)}%` : "—"}
            detail="Of assigned bookings"
            icon={<TrendingUp size={17} />}
          />
          <Stat
            label="Returning customers"
            value={retention(completed)}
            detail="Clients with prior visits"
            icon={<UsersRound size={17} />}
          />
          <Stat
            label="Average service duration"
            value={completed.length ? `${Math.round(duration / completed.length)} min` : "—"}
            detail="Based on booked duration"
            icon={<Clock3 size={17} />}
          />
          <Stat
            label="Service hours"
            value={`${hours.toLocaleString("en-KE")} hr`}
            detail="Completed booking time"
            icon={<Clock3 size={17} />}
          />
        </div>
      )}
      <Section
        title={money ? "Paid tips" : "Appointments over time"}
        detail={count > 0 ? `${formatDay(start)} – ${formatDay(end)}` : "Choose a valid period"}
      >
        {buckets ? (
          <Chart
            data={data(0, kind)}
            money={money}
            compare={data(-count, kind).reduce((s, d) => s + d.value, 0)}
          />
        ) : (
          <Empty title="No period selected" />
        )}
      </Section>
      {money ? (
        <Section title="Tips by visit">
          {completed.some(earnings) ? (
            <Table headers={["Date", "Service", "Tips"]}>
              {completed.filter(earnings).map((a) => (
                <tr key={a.id}>
                  <td>{formatDay(a.date)}</td>
                  <td>{services[a.service].name}</td>
                  <td>{cash(earnings(a))}</td>
                </tr>
              ))}
            </Table>
          ) : (
            <Empty title="No paid tips for these dates" />
          )}
        </Section>
      ) : (
        <div className="grid gap-4 xl:grid-cols-2">
          <Section title="Service distribution" detail="Most frequently performed services">
            <div className="grid gap-3 px-5 pb-5">
              {topServices.map((s) => (
                <div key={s.id}>
                  <div className="mb-1 flex justify-between gap-2">
                    <span>{s.label}</span>
                    <strong>{s.value}</strong>
                  </div>
                  <div className="h-2 rounded-full bg-[#f6edf0]">
                    <div
                      className="h-full rounded-full bg-[#70243c]"
                      style={{ width: `${completed.length ? (s.value / completed.length) * 100 : 0}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </Section>
          <Section title="Retention trends" detail="Returning clients who completed a visit">
            {buckets ? <Chart data={data(0, "retention")} /> : <Empty />}
          </Section>
        </div>
      )}
    </>
  );
}

export function Notifications({
  notices,
  follow,
  read,
  all,
}: {
  notices: Notice[];
  follow: (n: Notice) => void;
  read: (id: string) => void;
  all: () => void;
}) {
  const { today } = usePortal();
  const [filter, setFilter] = useState("All");
  const [type, setType] = useState("All types");
  const items = notices.filter(
    (n) =>
      (filter === "All" || n.unread === (filter === "Unread")) &&
      (type === "All types" || n.type === type),
  );
  const groups = [
    { label: "Today", items: items.filter((n) => n.date === today) },
    { label: "Yesterday", items: items.filter((n) => n.date === shiftDay(today, -1)) },
    { label: "Earlier", items: items.filter((n) => n.date < shiftDay(today, -1)) },
  ].filter((g) => g.items.length);
  return (
    <>
      <Heading title="Notifications" detail="Appointments, schedule changes and studio updates.">
        <Button variant="primary" onClick={all} disabled={!notices.some((n) => n.unread)}>
          Mark all as read
        </Button>
      </Heading>
      <div className="flex flex-wrap items-center gap-3">
        <Tabs
          values={["All", "Unread", "Read"]}
          value={filter}
          onChange={setFilter}
          label="Notification status"
        />
        <select
          className={`${field} w-auto`}
          aria-label="Notification type"
          value={type}
          onChange={(e) => setType(e.target.value)}
        >
          {["All types", "Appointments", "Schedule", "Studio"].map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </div>
      {groups.length ? (
        groups.map((g) => (
          <Section key={g.label} title={g.label}>
            <div className="divide-y divide-[#e9e3dc] px-5 pb-3">
              {g.items.map((n) => (
                <div
                  key={n.id}
                  className={`flex flex-wrap items-center gap-3 py-3 ${
                    n.unread ? "text-[#70243c]" : ""
                  }`}
                >
                  <span className="grid size-9 place-items-center rounded-lg bg-[#f6edf0] text-[#70243c]">
                    <Mail size={17} />
                  </span>
                  <div className="min-w-[150px] flex-1">
                    <strong className="inline-flex items-center gap-2">
                      {n.title}
                      {n.unread && (
                        <span aria-label="Unread" className="size-2 rounded-full bg-[#70243c]" />
                      )}
                    </strong>
                    <p className="mt-1 text-[#645b57]">{n.detail}</p>
                  </div>
                  {n.unread && (
                    <Button variant="ghost" onClick={() => read(n.id)}>
                      Mark as read
                    </Button>
                  )}
                  {(n.link || n.page) && (
                    <Button onClick={() => follow(n)}>
                      View <ArrowRight size={15} />
                    </Button>
                  )}
                </div>
              ))}
            </div>
          </Section>
        ))
      ) : (
        <div className={panel}>
          <Empty title="You're all caught up" detail="No notifications match this filter." />
        </div>
      )}
    </>
  );
}
export type Profile = {
  name: string;
  email: string;
  phone: string;
  bio: string;
  skills: string;
  image: string;
  file?: File;
  appointmentAlerts: boolean;
  scheduleAlerts: boolean;
};
export function ProfilePage({
  profile,
  save,
  password,
}: {
  profile: Profile;
  save: (p: Profile) => void;
  password: () => void;
}) {
  const { BUSINESS, role } = usePortal();
  const [draft, setDraft] = useState(profile);
  const [imageError, setImageError] = useState("");
  const fields = [
    { key: "name", label: "Full name", type: "text" },
    { key: "email", label: "Email address", type: "email" },
    { key: "phone", label: "Phone number", type: "tel" },
    { key: "skills", label: "Skills and specialties", type: "text" },
  ] as const;
  return (
    <>
      <Heading title="My Profile" detail="Manage your personal details and preview your team profile." />
      <div className="grid items-start gap-5 xl:grid-cols-[1.4fr_1fr]">
        <Section
          title="Personal information"
          detail="Your name and phone apply across your account. Your manager controls business access."
        >
          <form
            className="grid gap-4 px-5 pb-5"
            onSubmit={(e) => {
              e.preventDefault();
              if (draft.name.trim() && !imageError) save({ ...draft, name: draft.name.trim() });
            }}
          >
            <div className="flex flex-wrap items-center gap-3">
              <Avatar image={draft.image} name={draft.name} size="size-14" />
              <label className="grid min-h-11 gap-1 font-bold">
                Upload profile photo
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="max-w-[250px] text-[#645b57] file:mr-2 file:rounded-lg file:bg-[#f6edf0] file:px-2 file:py-1 file:text-[#70243c]"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    if (
                      f.size > 3_000_000 ||
                      !["image/png", "image/jpeg", "image/webp"].includes(f.type)
                    ) {
                      setImageError("Choose a PNG, JPEG or WebP no larger than 3 MB.");
                      return;
                    }
                    setImageError("");
                    const reader = new FileReader();
                    reader.onload = () =>
                      setDraft((d) => ({ ...d, file: f, image: String(reader.result) }));
                    reader.readAsDataURL(f);
                  }}
                />
              </label>
            </div>
            {imageError && (
              <p role="alert" className="text-[#70243c]">
                {imageError}
              </p>
            )}
            <div className="grid gap-3 sm:grid-cols-2">
              {fields.map((f) => (
                <label key={f.key} className="grid gap-1 font-bold">
                  {f.label}
                  <input
                    readOnly={f.key === "email"}
                    required={f.key === "name"}
                    type={f.type}
                    value={draft[f.key]}
                    onChange={(e) => setDraft({ ...draft, [f.key]: e.target.value })}
                    className={`${field} font-normal`}
                  />
                </label>
              ))}
            </div>
            <label className="grid gap-1 font-bold">
              Professional bio
              <textarea
                maxLength={1500}
                rows={3}
                value={draft.bio}
                onChange={(e) => setDraft({ ...draft, bio: e.target.value })}
                className={`${field} p-2 font-normal`}
              />
            </label>
            <fieldset className="grid gap-1 rounded-xl border border-[#e9e3dc] p-3">
              <legend className="px-1 font-bold">Notification preferences</legend>
              <label className="flex min-h-11 items-center gap-2">
                <input
                  type="checkbox"
                  checked={draft.appointmentAlerts}
                  onChange={(e) => setDraft({ ...draft, appointmentAlerts: e.target.checked })}
                  className="accent-[#70243c]"
                />{" "}
                Appointment updates
              </label>
              <label className="flex min-h-11 items-center gap-2">
                <input
                  type="checkbox"
                  checked={draft.scheduleAlerts}
                  onChange={(e) => setDraft({ ...draft, scheduleAlerts: e.target.checked })}
                  className="accent-[#70243c]"
                />{" "}
                Schedule updates
              </label>
            </fieldset>
            <Button variant="primary" type="submit" className="justify-self-start">
              Save changes
            </Button>
          </form>
        </Section>
        <div className="grid gap-5">
          {import.meta.env.VITE_TEAM_PHONE_ENROLLMENT === "true" && <PhoneVerification />}
          <Section title="Profile preview" detail="Your team identity">
            <div className="grid justify-items-center gap-2 px-5 pb-6 text-center">
              <Avatar image={draft.image} name={draft.name} size="size-20" />
              <h3 className="font-[family-name:var(--staff-display)] text-2xl font-bold">
                {draft.name}
              </h3>
              <p className="font-bold text-[#70243c]">
                {role} · {BUSINESS}
              </p>
              <p className="text-[#645b57]">{draft.bio}</p>
              {draft.skills && <p className="text-[#645b57]">{draft.skills}</p>}
            </div>
          </Section>
          <Section title="Account security">
            <div className="grid gap-3 px-5 pb-5">
              <p className="inline-flex items-center gap-2 text-[#325d43]">
                <ShieldCheck size={17} /> Active staff account
              </p>
              <p className="text-[#645b57]">Use your work email to request a password reset.</p>
              <Button onClick={password} className="justify-self-start">
                Change password
              </Button>
            </div>
          </Section>
        </div>
      </div>
    </>
  );
}
const topics = [
  [
    "Managing appointments",
    "Open My Appointments and select a visit. Confirm a pending booking, mark the customer as arrived, then complete the service. Ask your manager for cancellations or rescheduling.",
  ],
  [
    "Viewing schedules",
    "My Calendar shows bookings and breaks in business time. Review weekly shifts or record a break in My Availability. Contact your manager for leave.",
  ],
  [
    "Assigned services",
    "My Services shows the services you offer. The full catalogue applies when there are no individual assignments. Your manager controls prices and assignments.",
  ],
  [
    "Updating your profile",
    "Use My Profile to save a photo, contact number, bio, specialties and notification preferences. Your name and phone belong to your account across businesses.",
  ],
  [
    "Account security",
    "Use your personal invitation link to set a password. Request a reset from Team Portal if needed. Always sign out on shared devices.",
  ],
  [
    "How are tips calculated?",
    "My Earnings totals recorded tips on your completed and paid bookings. Contact your manager about commissions and payouts.",
  ],
];
export function Help() {
  const [query, setQuery] = useState("");
  const visible = topics.filter((t) => t.join(" ").toLowerCase().includes(query.toLowerCase()));
  return (
    <>
      <Heading
        title="Help & Support"
        detail="Answers for your day-to-day work in the Team Portal."
      ></Heading>
      <Section
        title="Help topics & FAQs"
        detail="Find a guide or expand a question."
        action={<SearchBox value={query} onChange={setQuery} placeholder="Search help topics" />}
      >
        <div className="divide-y divide-[#e9e3dc] px-5 pb-4">
          {visible.length ? (
            visible.map(([title, detail]) => (
              <details key={title} className="group">
                <summary className="flex min-h-12 list-none items-center justify-between gap-2 font-bold text-[#70243c]">
                  {title}
                  <ChevronRight size={17} className="group-open:rotate-90" />
                </summary>
                <p className="pb-4 text-[#645b57]">{detail}</p>
              </details>
            ))
          ) : (
            <Empty title="No help topics found" />
          )}
        </div>
      </Section>
    </>
  );
}
