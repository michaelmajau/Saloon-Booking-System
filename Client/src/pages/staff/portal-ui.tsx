import { useEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import {
  Scissors,
  ArrowDownRight,
  ArrowUpRight,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Inbox,
  Search,
  X,
} from "lucide-react";
import { useState } from "react";
import {
  usePortal,
  asTime,
  cash,
  formatDay,
  mins,
  ordered,
  shiftDay,
  showTime,
  weekStart,
  type Appointment,
} from "./portal-data";
export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex shrink-0 items-center gap-2.5">
      <span className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-[#70243c] text-white">
        <Scissors size={19} strokeWidth={1.8} />
      </span>
      {!compact && (
        <span className="text-[21px] leading-none font-bold tracking-[-.065em]">
          Bookify<span className="text-[#70243c]">KE</span>
        </span>
      )}
    </div>
  );
}
export const panel =
  "rounded-2xl border border-[#e9e3dc] bg-white shadow-[0_2px_5px_rgb(57_36_27/0.035)]";
export const field =
  "min-h-11 w-full rounded-lg border border-[#e9e3dc] bg-white px-3 text-[#252321] placeholder:text-[#645b57]";
export const kicker = "text-xs font-bold uppercase tracking-[.16em]";
export function Button({
  children,
  variant = "secondary",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "ghost" | "light" }) {
  const styles = {
    primary: "bg-[#70243c] text-white hover:bg-[#58172d]",
    secondary: "border border-[#e9e3dc] bg-white text-[#252321] hover:bg-[#f8f6f0]",
    ghost: "text-[#70243c] hover:bg-[#f6edf0]",
    light: "bg-white text-[#70243c] hover:bg-[#f7e9ed]",
  };
  return (
    <button
      type="button"
      {...props}
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-3.5 text-sm font-bold transition-colors disabled:opacity-50 ${styles[variant]} ${className}`}
    >
      {children}
    </button>
  );
}
export function IconButton({
  label,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      {...props}
      className={`relative grid size-11 shrink-0 place-items-center rounded-lg text-[#645b57] hover:bg-[#f6edf0] hover:text-[#70243c] ${
        props.className ?? ""
      }`}
    >
      {children}
    </button>
  );
}
export function Avatar({
  customer,
  image,
  name = "",
  size = "size-9",
}: {
  customer?: string;
  image?: string;
  name?: string;
  size?: string;
}) {
  const { customers } = usePortal();
  const c = customer === undefined ? undefined : customers[customer];
  return (
    <span
      className={`relative inline-grid shrink-0 place-items-center overflow-hidden rounded-full text-sm font-bold ${size} ${"bg-[#e9d8cc] text-[#70243c]"}`}
    >
      {(c?.name ?? name)
        .split(" ")
        .slice(0, 2)
        .map((x) => x[0])
        .join("") || "?"}
      {image && (
        <img
          key={image}
          className="absolute inset-0 size-full object-cover"
          src={image}
          alt=""
          onError={(e) => {
            e.currentTarget.hidden = true;
          }}
        />
      )}
    </span>
  );
}
export const tone: Record<string, string> = {
  Confirmed: "bg-[#eaf4ed] text-[#325d43]",
  Completed: "bg-[#eaf4ed] text-[#325d43]",
  Pending: "bg-[#f9efd9] text-[#735013]",
  Arrived: "bg-[#ebeff8] text-[#3a527d]",
  Cancelled: "bg-[#fbe9e8] text-[#922e37]",
  "No-show": "bg-[#fbe9e8] text-[#922e37]",
  Approved: "bg-[#eaf4ed] text-[#325d43]",
  Declined: "bg-[#fbe9e8] text-[#922e37]",
  "Pending approval": "bg-[#f9efd9] text-[#735013]",
  Break: "bg-[#f6efdf] text-[#695424]",
  Available: "bg-[#f1efec] text-[#645b57]",
  Paid: "bg-[#eaf4ed] text-[#325d43]",
  Unpaid: "bg-[#f9efd9] text-[#735013]",
};
export function Badge({ children }: { children: string }) {
  return (
    <span
      className={`inline-flex w-fit items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold ${
        tone[children] ?? "bg-[#f8f6f0] text-[#645b57]"
      }`}
    >
      <span className="size-1.5 rounded-full bg-current" />
      {children}
    </span>
  );
}
export function SearchBox({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}) {
  return (
    <label className="relative block">
      <Search aria-hidden size={16} className="absolute top-3.5 left-3 text-[#645b57]" />
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label={placeholder}
        placeholder={placeholder}
        type="search"
        className={`${field} pl-9`}
      />
    </label>
  );
}
export function Tabs({
  values,
  value,
  onChange,
  label,
}: {
  values: string[];
  value: string;
  onChange: (v: string) => void;
  label: string;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1 rounded-xl bg-[#f4f0eb] p-1">
      {values.map((x) => (
        <button
          key={x}
          type="button"
          aria-pressed={x === value}
          onClick={() => onChange(x)}
          className={`min-h-11 rounded-lg px-3 text-sm font-bold ${
            x === value
              ? "bg-white text-[#70243c] shadow-[0_2px_5px_rgb(57_36_27/0.035)]"
              : "text-[#645b57] hover:text-[#70243c]"
          }`}
        >
          {x}
        </button>
      ))}
    </div>
  );
}
export function Empty({
  title = "Nothing to show",
  detail = "Try a different filter or check back later.",
}: {
  title?: string;
  detail?: string;
}) {
  return (
    <div className="grid justify-items-center gap-2 px-4 py-11 text-center">
      <span className="grid size-12 place-items-center rounded-2xl bg-[#f6edf0] text-[#70243c]">
        <Inbox size={21} />
      </span>
      <strong>{title}</strong>
      <p className="text-[#645b57]">{detail}</p>
    </div>
  );
}
export function Heading({
  title,
  detail,
  children,
  label,
}: {
  title: string;
  detail: string;
  children?: ReactNode;
  label?: string;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        {label && <p className={`${kicker} mb-2 text-[#70243c]`}>{label}</p>}
        <h1 className="font-[family-name:var(--staff-display)] text-[32px] leading-tight font-semibold tracking-[-.035em] sm:text-[42px]">
          {title}
        </h1>
        <p className="mt-2 text-[15px] text-[#645b57]">{detail}</p>
      </div>
      {children}
    </div>
  );
}
export function Section({
  title,
  detail,
  action,
  children,
  className = "",
}: {
  title: string;
  detail?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`${panel} min-w-0 ${className}`}>
      <header className="flex flex-wrap items-start justify-between gap-2 px-5 pt-5 pb-4 sm:px-6">
        <div>
          <h2 className="font-[family-name:var(--staff-display)] text-[22px] leading-tight font-semibold tracking-tight">
            {title}
          </h2>
          {detail && <p className="mt-1.5 text-[#645b57]">{detail}</p>}
        </div>
        {action}
      </header>
      {children}
    </section>
  );
}
export function Stat({
  label,
  value,
  detail,
  icon,
  color = "bg-[#f6edf0] text-[#70243c]",
}: {
  label: string;
  value: string | number;
  detail: string;
  icon: ReactNode;
  color?: string;
}) {
  return (
    <article className={`${panel} min-w-0 p-4 transition-shadow hover:shadow-md sm:p-5`}>
      <div className="flex items-center justify-between gap-2">
        <span className={`grid size-9 shrink-0 place-items-center rounded-[10px] ${color}`}>{icon}</span>
        <ArrowUpRight aria-hidden size={15} className="text-[#8b766a]" />
      </div>
      <p className="mt-3 font-medium text-[#645b57]">{label}</p>
      <p
        key={value}
        className="mt-1 staff-enter text-[26px] leading-tight font-bold tracking-[-.05em] sm:text-[31px]"
      >
        {value}
      </p>
      <p className="mt-2 text-sm text-[#645b57]">{detail}</p>
    </article>
  );
}
export function Dialog({
  title,
  onClose,
  drawer,
  children,
}: {
  title: string;
  onClose: () => void;
  drawer?: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = ref.current;
    if (node && !node.open) node.showModal();
    return () => {
      if (node?.open) node.close();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className={`${
        drawer
          ? "ml-auto h-dvh max-h-dvh w-full max-w-[500px] rounded-l-2xl"
          : "m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-lg rounded-2xl"
      } overflow-auto border border-[#e9e3dc] bg-white text-[#252321] shadow-xl`}
    >
      <div className="min-h-full p-5 sm:p-7">
        <header className="mb-5 flex items-center justify-between gap-3 border-b border-[#e9e3dc] pb-3">
          <h2 className="font-[family-name:var(--staff-display)] text-2xl font-semibold">{title}</h2>
          <IconButton label="Close dialog" onClick={onClose}>
            <X size={20} />
          </IconButton>
        </header>
        {children}
      </div>
    </dialog>
  );
}
export function Chart({
  data,
  compare,
  money = false,
}: {
  data: { label: string; value: number }[];
  compare?: number;
  money?: boolean;
}) {
  const max = Math.max(4, ...data.map((d) => d.value));
  const ceiling = max > 10 ? Math.ceil(max / 4) * 4 : Math.ceil(max / 4) * 4;
  const total = data.reduce((sum, x) => sum + x.value, 0);
  const fmt = (n: number) => (money ? cash(n) : n.toLocaleString("en-KE", { maximumFractionDigits: 1 }));
  const tick = (n: number) =>
    money && n >= 1000 ? `${(n / 1000).toLocaleString("en-KE", { maximumFractionDigits: 1 })}k` : n;
  return (
    <div className="px-5 pb-5 sm:px-6">
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <strong className="text-[27px] tracking-tight">{fmt(total)}</strong>
        {compare !== undefined && (
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold ${
              total >= compare ? "bg-[#eaf4ed] text-[#325d43]" : "bg-[#f9efd9] text-[#735013]"
            }`}
          >
            {total >= compare ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />}
            {total > compare ? "+" : ""}
            {fmt(total - compare)} vs prior period
          </span>
        )}
      </div>
      <div className="relative ml-8 h-[120px]">
        <div className="pointer-events-none absolute inset-0 flex flex-col justify-between">
          {[1, 0.75, 0.5, 0.25, 0].map((i) => (
            <div key={i} className="relative border-t border-dashed border-[#e9e3dc]">
              <span className="absolute right-full -top-2 mr-2 text-xs text-[#645b57]">
                {tick(ceiling * i)}
              </span>
            </div>
          ))}
        </div>
        <div className="relative flex h-full items-end justify-around gap-1 sm:gap-2">
          {data.map((d, i) => (
            <div
              key={`${d.label}-${i}`}
              tabIndex={0}
              aria-label={`${d.label}: ${fmt(d.value)}`}
              className="group relative flex h-full min-w-0 flex-1 items-end justify-center rounded-sm"
            >
              <div
                style={{ height: `${Math.max(2, (d.value / ceiling) * 100)}%` }}
                className={`w-[68%] max-w-12 rounded-t-md transition-colors group-hover:bg-[#70243c] group-focus:bg-[#70243c] ${
                  i === data.length - 1 ? "bg-[#70243c]" : "bg-[#dfbcc8]"
                }`}
              />
              <span className="pointer-events-none absolute bottom-2/3 left-1/2 z-10 hidden -translate-x-1/2 whitespace-nowrap rounded-md bg-[#252321] px-2 py-1 text-xs text-white group-hover:block group-focus:block">
                {fmt(d.value)}
              </span>
            </div>
          ))}
        </div>
      </div>
      <div className="ml-8 mt-2 flex gap-1 sm:gap-2">
        {data.map((d, i) => (
          <span
            key={`${d.label}-${i}`}
            className="min-w-0 flex-1 truncate text-center text-xs text-[#645b57]"
            title={d.label}
          >
            {d.label}
          </span>
        ))}
      </div>
    </div>
  );
}

export function Calendar({
  appointments,
  open,
}: {
  appointments: Appointment[];
  open: (id: string) => void;
}) {
  const { customers, services, hours, hoursText, zone, today, now, breaks } = usePortal();
  const [date, setDate] = useState(today);
  const [view, setView] = useState("Week");
  const start =
    view === "Week" ? weekStart(date) : view === "Month" ? weekStart(`${date.slice(0, 7)}-01`) : date;
  const monthLast = new Date(Number(date.slice(0, 4)), Number(date.slice(5, 7)), 0).getDate();
  const count =
    view === "Day"
      ? 1
      : view === "Week"
        ? 7
        : Math.ceil(
            (Number(start.slice(8)) === 1
              ? 0
              : Array.from({ length: 7 }, (_, i) => shiftDay(start, i)).indexOf(
                  `${date.slice(0, 7)}-01`,
                )) /
              7 +
              monthLast / 7,
          ) * 7;
  const days = Array.from({ length: count }, (_, i) => shiftDay(start, i));
  const move = (by: number) => {
    if (view !== "Month") return setDate(shiftDay(date, by * count));
    const m = new Date(Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1 + by, 1));
    setDate(m.toISOString().slice(0, 10));
  };
  const spans = days
    .flatMap((d) => hours(d))
    .concat(
      appointments.filter((a) => days.includes(a.date)).map((a) => [mins(a.time), mins(a.end)]),
      breaks
        .filter((b) => days.includes(b.break_date))
        .map((b) => [mins(b.start_time.slice(0, 5)), mins(b.end_time.slice(0, 5))]),
    );
  const first =
    Math.floor(Math.min(480, ...spans.map((x) => x[0]), days.includes(today) ? mins(now) : 480) / 60) *
    60;
  const last =
    Math.ceil(
      Math.max(1140, ...spans.map((x) => x[1]), days.includes(today) ? mins(now) + 1 : 1140) / 60,
    ) * 60;
  const length = (last - first) / 60;
  return (
    <Section
      title={
        view === "Day"
          ? formatDay(date, { weekday: "long", day: "numeric", month: "long" })
          : formatDay(date, { month: "long", year: "numeric" })
      }
      detail={zone + " · personal schedule"}
      action={
        <Tabs values={["Day", "Week", "Month"]} value={view} onChange={setView} label="Calendar view" />
      }
    >
      <div className="flex flex-wrap items-center gap-2 px-5 pb-4 sm:px-6">
        <Button onClick={() => setDate(today)}>Today</Button>
        <IconButton label="Previous period" onClick={() => move(-1)}>
          <ChevronLeft size={19} />
        </IconButton>
        <IconButton label="Next period" onClick={() => move(1)}>
          <ChevronRight size={19} />
        </IconButton>
        <input
          aria-label="Calendar date"
          type="date"
          value={date}
          onChange={(e) => e.target.value && setDate(e.target.value)}
          className={`${field} w-auto max-w-full`}
        />
      </div>
      {view === "Month" ? (
        <>
          <div className="grid grid-cols-7 border-t border-[#e9e3dc] bg-[#f8f6f0] text-center">
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
              <span className="p-2 text-xs font-bold" key={d}>
                {d}
              </span>
            ))}
          </div>
          <div className="grid grid-cols-7 border-t border-[#e9e3dc]">
            {days.map((d) => {
              const items = appointments.filter((a) => a.date === d);
              return (
                <button
                  key={d}
                  aria-label={`${formatDay(d)}, ${items.length} appointments${", " + hoursText(d)}`}
                  onClick={() => {
                    setDate(d);
                    setView("Day");
                  }}
                  className={`min-h-[74px] min-w-0 border-r border-b border-[#e9e3dc] p-1 text-left align-top sm:p-2 ${
                    d === today
                      ? "bg-[#f6edf0] font-bold text-[#70243c]"
                      : d.slice(0, 7) !== date.slice(0, 7)
                        ? "bg-[#f8f6f0] text-[#645b57]"
                        : "hover:bg-[#f8f6f0]"
                  }`}
                >
                  <span>{Number(d.slice(8))}</span>
                  {!hours(d).length && (
                    <span className="mt-1 block truncate text-xs text-[#485782]">Off</span>
                  )}
                  {items.length > 0 && (
                    <span className="mt-1 block truncate rounded bg-[#f6edf0] px-1 text-xs text-[#70243c]">
                      {items.length} <span className="hidden sm:inline">booked</span>
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </>
      ) : (
        <div className="overflow-x-auto">
          <div className={view === "Week" ? "min-w-[740px]" : "min-w-0"}>
            <div
              className="grid border-y border-[#e9e3dc] bg-[#f8f6f0]"
              style={{ gridTemplateColumns: `64px repeat(${days.length}, minmax(0,1fr))` }}
            >
              <div className="p-2 text-center text-xs text-[#645b57]">Time</div>
              {days.map((d) => (
                <div
                  key={d}
                  className={`border-l border-[#e9e3dc] px-1 py-2 text-center ${
                    d === today ? "bg-[#f6edf0] text-[#70243c]" : ""
                  }`}
                >
                  <strong>
                    {formatDay(d, { weekday: "short" })} {Number(d.slice(8))}
                  </strong>
                  <p className="text-xs">{hoursText(d)}</p>
                </div>
              ))}
            </div>
            <div
              className="grid"
              style={{ gridTemplateColumns: `64px repeat(${days.length}, minmax(0,1fr))` }}
            >
              <div>
                {Array.from({ length }, (_, i) => (
                  <div
                    key={i}
                    className="h-[54px] border-b border-[#e9e3dc] p-1 text-center text-xs text-[#645b57]"
                  >
                    {showTime(asTime(first + 60 * i))}
                  </div>
                ))}
              </div>
              {days.map((d) => {
                const block = (from: number, to: number) => ({
                  top: (from - first) * 0.9,
                  height: (to - from) * 0.9,
                });
                return (
                  <div key={d} className="relative border-l border-[#e9e3dc]">
                    {Array.from({ length }, (_, i) => (
                      <div key={i} className="h-[54px] border-b border-[#e9e3dc]" />
                    ))}
                    <div className="absolute inset-0 bg-[#eeece8]/80 text-[#645b57] text-xs">
                      Unavailable
                    </div>
                    {hours(d).map(([a, b]) => (
                      <div
                        key={a}
                        style={block(a, b)}
                        className="absolute inset-x-0 bg-white border-y border-[#e9e3dc]"
                      />
                    ))}
                    {breaks
                      .filter((b) => b.break_date === d)
                      .map((b) => (
                        <div
                          key={b.break_id}
                          style={block(mins(b.start_time.slice(0, 5)), mins(b.end_time.slice(0, 5)))}
                          className="absolute inset-x-0 bg-[#f6efdf] text-xs overflow-hidden"
                        >
                          Break · {b.note}
                        </div>
                      ))}
                    {appointments
                      .filter((a) => a.date === d && !["Cancelled", "No-show"].includes(a.status))
                      .sort(ordered)
                      .map((a) => {
                        const s = services[a.service];
                        return (
                          <button
                            key={a.id}
                            onClick={() => open(a.id)}
                            title={`${customers[a.customer].name} · ${s.name} · ${a.status}`}
                            aria-label={`${customers[a.customer].name}, ${s.name}, ${showTime(
                              a.time,
                            )}, ${a.status}`}
                            style={{
                              top: block(mins(a.time), mins(a.time) + a.duration).top,
                              minHeight: Math.max(27, a.duration * 0.9 - 2),
                            }}
                            className={`absolute inset-x-0.5 z-10 overflow-hidden rounded border-l-2 border-current px-1.5 text-left text-xs ${
                              tone[a.status]
                            } hover:z-20 hover:shadow-md`}
                          >
                            <strong className="block truncate">{customers[a.customer].name}</strong>
                            <span className="block truncate">
                              {a.time}–{asTime(mins(a.time) + a.duration)} · {s.name} · {a.status}
                            </span>
                          </button>
                        );
                      })}
                    {d === today && (
                      <div
                        className="pointer-events-none absolute inset-x-0 z-20 border-t-2 border-[#70243c]"
                        style={{ top: (mins(now) - first) * 0.9 }}
                      >
                        <span className="absolute -top-1 -left-0.5 size-2 rounded-full bg-[#70243c]" />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
      <div className="flex flex-wrap gap-2 p-4">
        {["Confirmed", "Arrived", "Completed", "Break", "Available"].map((x) => (
          <Badge key={x}>{x}</Badge>
        ))}
        <span className="self-center text-xs text-[#645b57]">
          Wine line: current time ({showTime(now)})
        </span>
      </div>
    </Section>
  );
}
export function Timeline({ list, open }: { list: Appointment[]; open: (id: string) => void }) {
  const { customers, services, breaks, today } = usePortal();
  const actual = list.filter((a) => !["Cancelled", "No-show"].includes(a.status)).sort(ordered);
  const slots = breaks
    .filter((b) => b.break_date === today)
    .map((b) => ({
      time: b.start_time.slice(0, 5),
      title: b.note || "Scheduled break",
      detail: "Until " + b.end_time.slice(0, 5),
      state: "Break",
      key: b.break_id,
    }));
  const entries = [
    ...actual.map((a) => ({
      time: a.time,
      title: customers[a.customer].name,
      detail: services[a.service].name,
      state: a.status,
      id: a.id,
      key: a.id,
    })),
    ...slots.map((s) => ({ ...s, id: undefined })),
  ].sort((a, b) => a.time.localeCompare(b.time));
  return (
    <div className="px-5 pb-4 sm:px-6">
      {entries.map((e) => (
        <div key={e.key} className="grid min-h-[63px] grid-cols-[62px_17px_minmax(0,1fr)] gap-1.5">
          <time className="pt-3 text-xs font-bold text-[#645b57]">{showTime(e.time)}</time>
          <div className="relative flex justify-center">
            <span className="absolute inset-y-0 w-px bg-[#e9e3dc]" />
            <span
              className={`relative mt-[15px] size-2.5 rounded-full ring-[3px] ring-white ${
                e.state === "Completed"
                  ? "bg-[#679474]"
                  : e.state === "Break" || e.state === "Pending"
                    ? "bg-[#b48a44]"
                    : e.state === "Available"
                      ? "bg-[#a99e95]"
                      : "bg-[#70243c]"
              }`}
            />
          </div>
          {e.id ? (
            <button
              onClick={() => open(e.id!)}
              className={`mb-1.5 flex flex-wrap items-center justify-between gap-x-1 gap-y-0 rounded-lg px-2 py-1.5 text-left hover:bg-[#f6edf0] ${
                e.state === "Arrived" ? "bg-[#faf2f5]" : ""
              }`}
            >
              <span className="min-w-0">
                <strong className="block">{e.title}</strong>
                <span className="text-sm text-[#645b57]">{e.detail}</span>
              </span>
              <Badge>{e.state}</Badge>
            </button>
          ) : (
            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-x-1 rounded-lg px-2 py-1.5">
              <span>
                <strong className="block font-medium">{e.title}</strong>
                <span className="text-sm text-[#645b57]">{e.detail}</span>
              </span>
              <Badge>{e.state}</Badge>
            </div>
          )}
        </div>
      ))}
      {actual.length === 0 && (
        <Empty title="No appointments today" detail="New bookings will appear on this schedule." />
      )}
    </div>
  );
}
export function AppointmentRows({ items, open }: { items: Appointment[]; open: (id: string) => void }) {
  const { customers, services } = usePortal();
  return items.length ? (
    <div className="divide-y divide-[#e9e3dc] px-5 pb-3 sm:px-6">
      {items.map((a) => (
        <button
          key={a.id}
          onClick={() => open(a.id)}
          className="flex min-h-[65px] w-full flex-wrap items-center gap-2 rounded-md py-2 text-left hover:bg-[#f8f6f0]"
        >
          <Avatar customer={a.customer} />
          <span className="min-w-0 flex-1">
            <strong className="block">{customers[a.customer].name}</strong>
            <span className="text-[#645b57]">{services[a.service].name}</span>
          </span>
          <span className="flex items-center gap-1 text-xs font-semibold text-[#645b57]">
            <CalendarDays size={13} />
            {formatDay(a.date, { day: "numeric", month: "short" })} <Clock3 size={13} className="ml-1" />
            {showTime(a.time)}
          </span>
        </button>
      ))}
    </div>
  ) : (
    <Empty title="No appointments found" />
  );
}
