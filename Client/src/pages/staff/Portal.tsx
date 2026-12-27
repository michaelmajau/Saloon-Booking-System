import { useLocation, useNavigate } from "react-router-dom";
import { BusinessContext } from "../../components/BusinessContext";
import { api } from "../../lib/api";
import { supabase } from "../../lib/supabase";
import "./staff.css";
import { useEffect, useState, useContext, useCallback, useRef } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Bell,
  CalendarDays,
  CalendarRange,
  Check,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  ClipboardList,
  Clock3,
  LayoutGrid,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Scissors,
  Search,
  Settings,
  Sparkles,
  TrendingUp,
  UserRound,
  UsersRound,
  Wallet,
  X,
} from "lucide-react";
import {
  active,
  cash,
  done,
  earnings,
  formatDay,
  loadPortal,
  mins,
  ordered,
  PortalContext,
  shiftDay,
  showTime,
  usePortal,
  type Workspace,
  type Appointment,
  type Notice,
  type Status,
} from "./portal-data";
import {
  AppointmentRows,
  Avatar,
  Badge,
  Button,
  Calendar,
  Chart,
  Dialog,
  Empty,
  field,
  Heading,
  IconButton,
  kicker,
  Logo,
  panel,
  SearchBox,
  Section,
  Stat,
  Timeline,
} from "./portal-ui";
import {
  Analytics,
  Appointments,
  Availability,
  CustomerDirectory,
  Help,
  Notifications,
  ProfilePage,
  ServiceDirectory,
  type Profile,
  type Mutation,
} from "./portal-pages";

const groups = [
  {
    title: "Workspace",
    items: [
      { name: "Overview", icon: LayoutGrid },
      { name: "My Appointments", icon: ClipboardList },
      { name: "My Calendar", icon: CalendarRange },
      { name: "My Customers", icon: UsersRound },
    ],
  },
  {
    title: "Management",
    items: [
      { name: "My Services", icon: Scissors },
      { name: "My Availability", icon: Clock3 },
      { name: "My Earnings", icon: Wallet },
      { name: "My Performance", icon: TrendingUp },
    ],
  },
  {
    title: "Account",
    items: [
      { name: "Notifications", icon: Bell },
      { name: "My Profile", icon: UserRound },
      { name: "Help & Support", icon: CircleHelp },
    ],
  },
];
const pageNames = groups.flatMap((g) => g.items.map((i) => i.name));
function NoticeIcon({ type }: { type: string }) {
  const Icon =
    type === "Appointments"
      ? CalendarDays
      : type === "Schedule"
        ? Clock3
        : type === "Account"
          ? UserRound
          : Bell;
  return (
    <span className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-[#f6edf0] text-[#70243c]">
      <Icon size={16} />
    </span>
  );
}
function NoticeRow({ n, click }: { n: Notice; click: () => void }) {
  return (
    <button
      onClick={click}
      className="flex min-h-14 w-full items-center gap-3 rounded-lg py-2 text-left hover:bg-[#f8f6f0]"
    >
      <NoticeIcon type={n.type} />
      <span className="flex-1">
        <strong className="block">{n.title}</strong>
        <span className="text-[#645b57]">{n.detail}</span>
      </span>
      {n.unread && <span aria-label="Unread" className="size-2 shrink-0 rounded-full bg-[#70243c]" />}
    </button>
  );
}
function Overview({
  appointments,
  notices,
  profile,
  go,
  open,
  change,
  notice,
}: {
  appointments: Appointment[];
  notices: Notice[];
  profile: Profile;
  go: (p: string) => void;
  open: (id: string) => void;
  change: (id: string, status: Status) => void;
  notice: (n: Notice) => void;
}) {
  const { showTips, now, today, BUSINESS, customers, services, hoursText, zone } = usePortal();
  const [metric, setMetric] = useState("Appointments");
  const list = appointments.filter((a) => a.date === today);
  const completed = list.filter(done);
  const upcoming = list.filter((a) => active(a) && a.end > now);
  const next =
    [...upcoming].sort(ordered).find((a) => a.status === "Arrived") ??
    [...upcoming].sort(ordered).find((a) => a.time >= now) ??
    [...upcoming].sort(ordered)[0];
  const customer = next && customers[next.customer];
  const service = next && services[next.service];
  const minutes = next ? mins(next.time) - mins(now) : 0;
  const series = (offset: number) =>
    Array.from({ length: 7 }, (_, i) => {
      const date = shiftDay(today, i - 6 + offset);
      const rows = appointments.filter((a) => a.date === date && done(a));
      const value =
        metric === "Service hours" ? rows.reduce((sum, a) => sum + a.duration, 0) / 60 : rows.length;
      return { label: formatDay(date, { weekday: "short" }), value };
    });
  return (
    <>
      <Heading
        label="YOUR WORKSPACE"
        title={`Good ${now < "12:00" ? "morning" : now < "17:00" ? "afternoon" : "evening"}, ${
          profile.name.trim().split(" ")[0] || "there"
        }.`}
        detail={`Here's what your day at ${BUSINESS} looks like.`}
      >
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex min-h-9 items-center gap-2 rounded-full border border-[#dce8da] bg-[#edf4e9] px-3 text-sm font-semibold text-[#37583d]">
            <span className="size-2 rounded-full bg-[#558361]" />
            {hoursText(today)}
          </span>
          <span className="inline-flex min-h-9 items-center gap-2 rounded-full border border-[#e9e3dc] bg-white px-3 text-sm font-semibold text-[#645b57]">
            <CalendarDays size={15} />
            {formatDay(today, { weekday: "short", day: "numeric", month: "short" })}
          </span>
        </div>
      </Heading>
      <div
        className={`grid grid-cols-2 gap-3 sm:gap-4 ${showTips ? "xl:grid-cols-4" : "xl:grid-cols-3"}`}
      >
        <Stat
          label="Today's appointments"
          value={list.length}
          detail="On your schedule today"
          icon={<CalendarDays size={18} />}
        />
        <Stat
          label="Completed"
          value={completed.length}
          detail={`${
            list.length ? Math.round((completed.length / list.length) * 100) : 0
          }% of today's bookings`}
          icon={<Check size={19} />}
          color="bg-[#eaf3ec] text-[#37624a]"
        />
        <Stat
          label="Upcoming"
          value={upcoming.length}
          detail={next ? `Next at ${showTime(next.time)}` : "No bookings remaining"}
          icon={<Clock3 size={18} />}
          color="bg-[#f8efdf] text-[#77521f]"
        />
        {showTips && (
          <Stat
            label="Today's tips"
            value={cash(completed.reduce((sum, a) => sum + earnings(a), 0))}
            detail="Completed and paid visits"
            icon={<Wallet size={18} />}
            color="bg-[#f2ece6] text-[#80583a]"
          />
        )}
      </div>
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.42fr)_minmax(0,1fr)]">
        <div className="grid min-w-0 gap-5">
          <section
            className="relative isolate overflow-hidden rounded-2xl bg-[#622036] p-5 text-white shadow-[0_2px_5px_rgb(57_36_27/0.035)] sm:p-6"
            style={{ backgroundImage: "linear-gradient(115deg,#602036,#762841 70%,#83334c)" }}
          >
            <svg
              viewBox="0 0 330 300"
              aria-hidden
              className="pointer-events-none absolute -right-14 -bottom-26 -z-10 h-[345px] w-[380px] text-[#d597a9]/35"
            >
              <g fill="none" stroke="currentColor" strokeWidth="1">
                <ellipse cx="218" cy="158" rx="91" ry="87" transform="rotate(-30 218 158)" />
                <ellipse cx="218" cy="158" rx="111" ry="105" transform="rotate(-30 218 158)" />
                <ellipse cx="218" cy="158" rx="131" ry="123" transform="rotate(-30 218 158)" />
                <ellipse cx="218" cy="158" rx="151" ry="142" transform="rotate(-30 218 158)" />
                <ellipse cx="218" cy="158" rx="171" ry="161" transform="rotate(-30 218 158)" />
                <ellipse cx="218" cy="158" rx="191" ry="180" transform="rotate(-30 218 158)" />
              </g>
              <path d="M230 67q1 15 15 16-14 1-15 16-1-15-15-16 14-1 15-16Z" fill="currentColor" />
            </svg>
            <div className="flex min-h-8 flex-wrap items-center justify-between gap-2">
              <p className={`${kicker} inline-flex items-center gap-2 text-[#ffe0b4]`}>
                <Sparkles size={15} /> NEXT APPOINTMENT
              </p>
              {next && (
                <span className="rounded-full border border-white/35 bg-[#622036] px-2.5 py-1 text-xs font-bold text-white">
                  {next.status}
                </span>
              )}
            </div>
            {next && customer && service ? (
              <>
                <div className="mt-4 flex items-center gap-3">
                  <Avatar customer={next.customer} size="size-12" />
                  <div>
                    <h2 className="font-[family-name:var(--staff-display)] text-[29px] leading-tight font-semibold">
                      {customer.name}
                    </h2>
                    <p className="mt-1 text-[#f9e0e7]">{service.name}</p>
                  </div>
                </div>
                <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-white">
                  <span className="inline-flex items-center gap-1.5">
                    <Clock3 size={15} /> {showTime(next.time)}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Scissors size={15} /> {next.duration} min
                  </span>
                  <span className="rounded-full bg-[#f9e6c8] px-2.5 py-1 text-xs font-bold text-[#66471d]">
                    {next.status === "Arrived"
                      ? "Checked in"
                      : minutes > 0
                        ? `In ${Math.floor(minutes / 60) ? `${Math.floor(minutes / 60)} hr ` : ""}${
                            minutes % 60 ? `${minutes % 60} min` : ""
                          }`
                        : "Scheduled today"}
                  </span>
                </div>
                <div className="mt-5 flex flex-wrap gap-2.5">
                  <Button variant="light" onClick={() => open(next.id)}>
                    View appointment <ArrowRight size={15} />
                  </Button>
                  {next.status === "Confirmed" && (
                    <Button
                      className="border-white/40 bg-transparent! text-white! hover:bg-white/10!"
                      onClick={() => change(next.id, "Arrived")}
                    >
                      Mark as arrived
                    </Button>
                  )}
                </div>
              </>
            ) : (
              <div className="py-7">
                <h2 className="font-[family-name:var(--staff-display)] text-2xl">
                  You're all caught up.
                </h2>
                <p className="mt-2 text-[#f9e0e7]">No more appointments on your schedule today.</p>
                <Button variant="light" className="mt-4" onClick={() => go("My Calendar")}>
                  Open calendar
                </Button>
              </div>
            )}
          </section>
          <Section
            title="Weekly performance"
            detail="Your activity over the last 7 days"
            action={
              <select
                className={`${field} w-auto max-w-full`}
                aria-label="Weekly performance metric"
                value={metric}
                onChange={(e) => setMetric(e.target.value)}
              >
                {["Appointments", "Service hours"].map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
            }
          >
            <Chart data={series(0)} compare={series(-7).reduce((s, d) => s + d.value, 0)} />
          </Section>
          <Section
            title="Upcoming appointments"
            detail="Your next visits after today"
            action={
              <Button variant="ghost" onClick={() => go("My Appointments")}>
                View all <ArrowUpRight size={15} />
              </Button>
            }
          >
            <AppointmentRows
              items={appointments
                .filter((a) => active(a) && a.date > today)
                .sort(ordered)
                .slice(0, 3)}
              open={open}
            />
          </Section>
        </div>
        <div className="grid min-w-0 gap-5">
          <Section
            title="Today's schedule"
            detail={hoursText(today) + " · " + zone}
            action={
              <IconButton
                label="Open calendar"
                onClick={() => go("My Calendar")}
                className="border border-[#e9e3dc]"
              >
                <CalendarDays size={17} />
              </IconButton>
            }
          >
            <Timeline list={list} open={open} />
            <div className="border-t border-[#e9e3dc] px-5 py-1 sm:px-6">
              <Button variant="ghost" className="w-full" onClick={() => go("My Calendar")}>
                View full calendar <ArrowRight size={15} />
              </Button>
            </div>
          </Section>
          <Section
            title="Recent notifications"
            action={
              <IconButton label="Open notifications" onClick={() => go("Notifications")}>
                <ArrowUpRight size={18} />
              </IconButton>
            }
          >
            <div className="divide-y divide-[#e9e3dc] px-5 pb-4 sm:px-6">
              {!notices.length && <Empty title="No notifications" />}
              {notices.slice(0, 3).map((n) => (
                <NoticeRow key={n.id} n={n} click={() => notice(n)} />
              ))}
            </div>
          </Section>
        </div>
      </div>
    </>
  );
}

const routes: Record<string, string> = {
  Overview: "dashboard",
  "My Appointments": "appointments",
  "My Calendar": "calendar",
  "My Customers": "customers",
  "My Services": "services",
  "My Availability": "availability",
  "My Earnings": "earnings",
  "My Performance": "performance",
  Notifications: "notifications",
  "My Profile": "profile",
  "Help & Support": "help",
};
export default function StaffDashboard() {
  const membership = useContext(BusinessContext)!;
  const [data, setData] = useState<Workspace>();
  const [error, setError] = useState("");
  const [stamp, tick] = useState(() => new Date());
  const generation = useRef(0);
  const refresh = useCallback(async () => {
    const request = ++generation.current;
    try {
      const snapshot = await loadPortal();
      if (request === generation.current) {
        setData(snapshot);
        setError("");
      }
    } catch (e) {
      if (request === generation.current)
        setError(e instanceof Error ? e.message : "Unable to load workspace");
    }
  }, []);
  useEffect(() => {
    void refresh();
    const timer = setInterval(() => tick(new Date()), 30000);
    const reload = setInterval(() => {
      if (!document.hidden) void refresh();
    }, 300000);
    const focus = () => {
      tick(new Date());
      void refresh();
    };
    window.addEventListener("focus", focus);
    return () => {
      generation.current++;
      clearInterval(timer);
      clearInterval(reload);
      window.removeEventListener("focus", focus);
    };
  }, [refresh]);
  if (error)
    return (
      <div role="alert" className="staff-portal min-h-screen p-12">
        {error} <Button onClick={() => void refresh()}>Retry</Button>
      </div>
    );
  if (!data)
    return (
      <div className="staff-portal min-h-screen p-10" role="status">
        <span className="sr-only">Loading staff workspace</span>
        <div className="h-20 rounded-xl bg-white animate-pulse" />
        <div className="mt-6 h-96 rounded-xl bg-white animate-pulse" />
      </div>
    );
  return (
    <PortalContext.Provider
      value={{
        ...data,
        today: data.day.format(stamp),
        now: data.clock.format(stamp),
        BUSINESS: membership.businesses.business_name,
        role: membership.staff_type || membership.role,
      }}
    >
      <Portal refresh={refresh} />
    </PortalContext.Provider>
  );
}
function Portal({ refresh }: { refresh: () => Promise<void> }) {
  const { appointments, notices, customers, services, profile, BUSINESS, role, today, zone } =
    usePortal();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const page = pageNames.find((p) => routes[p] === pathname.split("/").at(-1)) ?? "Overview";
  const [selected, select] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<{ id: string; status: Status } | null>(null);
  const busy = useRef(false);
  const [failure, setFailure] = useState("");
  const [collapsed, setCollapsed] = useState(false);
  const [more, setMore] = useState(false);
  const [menu, setMenu] = useState<"profile" | "notices" | null>(null);
  const [toast, setToast] = useState("");
  const [search, setSearch] = useState<string | null>(null);

  const activeAppointment = appointments.find((a) => a.id === selected);
  const unread = notices.filter((n) => n.unread).length;
  useEffect(() => {
    select(null);
    setMenu(null);
    setMore(false);
    setSearch(null);
    setConfirm(null);
    window.scrollTo(0, 0);
  }, [pathname]);
  const go = (p: string) => {
    setMore(false);
    setMenu(null);
    navigate("/staff/" + routes[p]);
  };
  const open = (id: string) => {
    select(id);
    setMenu(null);
    setSearch(null);
  };
  const mutate: Mutation = async (path, method, body) => {
    if (busy.current) return false;
    busy.current = true;
    try {
      await api(path, {
        method,
        body: body instanceof File ? body : JSON.stringify(body),
        headers: body instanceof File ? { "Content-Type": body.type } : undefined,
      });
      await refresh();
      if (!(body instanceof File)) setToast("Changes saved.");
      return true;
    } catch (e) {
      setFailure(e instanceof Error ? e.message : "Unable to save changes");
      return false;
    } finally {
      busy.current = false;
    }
  };
  const change = async (id: string, status: Status) => {
    const code =
      status === "Arrived" ? "checked_in" : status === "No-show" ? "no_show" : status.toLowerCase();
    if (await mutate("/staff/appointments/" + id, "PATCH", { status: code })) setConfirm(null);
  };
  const read = (id: string) => void mutate("/staff/notifications", "PATCH", { id });
  const follow = (n: Notice) => {
    if (n.unread) read(n.id);
    if (n.link) open(n.link);
    else go(n.page || "Notifications");
  };
  const signOut = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) setFailure(error.message);
    else navigate("/team/login", { replace: true });
  };
  const save = async (p: Profile) => {
    if (p.file && !(await mutate("/staff/profile/photo", "POST", p.file))) return;
    await mutate("/staff/profile", "PATCH", {
      fullName: p.name,
      phone: p.phone,
      specialty: p.skills,
      bio: p.bio,
      appointmentAlerts: p.appointmentAlerts,
      scheduleAlerts: p.scheduleAlerts,
    });
  };
  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(""), 4200);
    return () => window.clearTimeout(id);
  }, [toast]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearch("");
      }
      if (e.key === "Escape") {
        setMenu(null);
        setMore(false);
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  const render = () => {
    switch (page) {
      case "My Appointments":
        return <Appointments appointments={appointments} open={open} />;
      case "My Calendar":
        return (
          <>
            <Heading title={page} detail="Plan your day, see bookings and check your working hours." />
            <Calendar appointments={appointments} open={open} />
          </>
        );
      case "My Customers":
        return <CustomerDirectory appointments={appointments} open={open} />;
      case "My Services":
        return <ServiceDirectory appointments={appointments} />;
      case "My Availability":
        return <Availability mutate={mutate} />;
      case "My Earnings":
      case "My Performance":
        return <Analytics key={page} money={page === "My Earnings"} appointments={appointments} />;
      case "Notifications":
        return (
          <Notifications
            notices={notices}
            follow={follow}
            read={read}
            all={() => void mutate("/staff/notifications", "PATCH", { all: true })}
          />
        );
      case "My Profile":
        return (
          <ProfilePage
            profile={profile}
            save={save}
            password={() => navigate("/forgot-password?from=team")}
          />
        );
      case "Help & Support":
        return <Help />;
      default:
        return (
          <Overview
            appointments={appointments}
            notices={notices}
            profile={profile}
            go={go}
            open={open}
            change={change}
            notice={follow}
          />
        );
    }
  };
  return (
    <div className="staff-portal min-h-screen">
      <aside
        className={`fixed inset-y-0 left-0 z-30 hidden flex-col border-r border-[#e9e3dc] bg-white transition-[width] lg:flex ${
          collapsed ? "w-[76px]" : "w-[236px]"
        }`}
      >
        <div className={`flex h-[72px] items-center ${collapsed ? "justify-center" : "px-5"}`}>
          <Logo compact={collapsed} />
        </div>
        <div
          className={`mx-3 mb-4 flex items-center gap-3 rounded-xl border border-[#e9e3dc] bg-[#fbf8f4] ${
            collapsed ? "justify-center p-1.5" : "p-2.5"
          }`}
        >
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[#eedfd4] font-[family-name:var(--staff-display)] text-lg font-bold text-[#70243c]">
            {BUSINESS[0]}
          </span>
          {!collapsed && (
            <div className="min-w-0">
              <p className="truncate font-bold">{BUSINESS}</p>
              <p className="text-xs font-semibold text-[#645b57]">Staff workspace</p>
            </div>
          )}
        </div>
        <nav aria-label="Staff navigation" className="flex-1 overflow-y-auto px-3">
          {groups.map((g) => (
            <div className="mb-3" key={g.title}>
              <p className={`${kicker} ${collapsed ? "sr-only" : "px-3 py-1.5 text-[#645b57]"}`}>
                {g.title}
              </p>
              {g.items.map(({ name, icon: Icon }) => (
                <button
                  key={name}
                  title={name}
                  aria-current={page === name ? "page" : undefined}
                  onClick={() => go(name)}
                  className={`relative flex min-h-11 w-full items-center gap-2.5 rounded-lg text-left font-semibold ${
                    collapsed ? "justify-center" : "px-3"
                  } ${
                    page === name
                      ? "bg-[#f6edf0] font-bold text-[#70243c]"
                      : "text-[#645b57] hover:bg-[#f8f6f0] hover:text-[#70243c]"
                  }`}
                >
                  <Icon size={17} strokeWidth={1.8} />
                  <span className={collapsed ? "sr-only" : ""}>{name}</span>
                  {name === "Notifications" && unread > 0 && (
                    <span
                      className={`rounded-full bg-[#ebd5dd] text-xs font-bold text-[#70243c] ${
                        collapsed
                          ? "absolute top-1 right-1 size-2 overflow-hidden text-[0px]"
                          : "ml-auto px-1.5 py-0.5"
                      }`}
                    >
                      {unread}
                    </span>
                  )}
                </button>
              ))}
            </div>
          ))}
        </nav>
        <div className="mt-auto border-t border-[#e9e3dc] p-3">
          <button
            onClick={() => go("My Profile")}
            className={`flex min-h-11 w-full items-center gap-2.5 rounded-lg text-left hover:bg-[#f8f6f0] ${
              collapsed ? "justify-center" : "px-1.5"
            }`}
          >
            <Avatar image={profile.image} name={profile.name} />
            <span className={collapsed ? "sr-only" : "min-w-0"}>
              <strong className="block truncate">{profile.name}</strong>
              <span className="text-xs text-[#645b57]">{role}</span>
            </span>
          </button>
          <button
            onClick={signOut}
            className={`mt-1 flex min-h-11 w-full items-center gap-2.5 rounded-lg text-[#645b57] hover:bg-[#f8f6f0] hover:text-[#70243c] ${
              collapsed ? "justify-center" : "px-3"
            }`}
          >
            <LogOut size={16} />
            <span className={collapsed ? "sr-only" : ""}>Sign out</span>
          </button>
        </div>
      </aside>
      <div className={`transition-[margin] ${collapsed ? "lg:ml-[76px]" : "lg:ml-[236px]"}`}>
        <header className="sticky top-0 z-20 flex h-[72px] items-center justify-between gap-2 border-b border-[#e9e3dc] bg-white px-3 sm:px-6 xl:px-8">
          <div className="flex min-w-0 items-center gap-2">
            <IconButton
              label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              aria-expanded={!collapsed}
              onClick={() => setCollapsed((x) => !x)}
              className="hidden lg:grid"
            >
              {collapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
            </IconButton>
            <button className="lg:hidden" aria-label="Go to overview" onClick={() => go("Overview")}>
              <Logo compact />
            </button>
            <button
              onClick={() => go("Overview")}
              className="hidden font-medium text-[#645b57] sm:inline"
            >
              Team Portal
            </button>
            <ChevronRight size={14} className="hidden shrink-0 text-[#645b57] sm:block" />
            <strong className="truncate">{page}</strong>
          </div>
          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            <button
              onClick={() => setSearch("")}
              aria-label="Search workspace"
              className="flex min-h-11 items-center gap-2 rounded-lg px-2.5 text-[#645b57] hover:bg-[#f8f6f0] sm:border sm:border-[#e9e3dc] sm:bg-[#fcfaf7] sm:px-3"
            >
              <Search size={17} />
              <span className="hidden sm:inline">Search anything</span>
              <kbd className="ml-2 hidden rounded border border-[#e9e3dc] bg-white px-1.5 py-0.5 text-xs xl:inline">
                ⌘ K
              </kbd>
            </button>
            <span className="ml-2 hidden items-center gap-2 text-[#645b57] 2xl:flex">
              <CalendarDays size={15} />
              {formatDay(today, { day: "numeric", month: "short" })}
            </span>
            <div className="relative">
              <IconButton
                label={`Notifications${unread ? ` (${unread} unread)` : ""}`}
                aria-expanded={menu === "notices"}
                onClick={() => setMenu(menu === "notices" ? null : "notices")}
              >
                <Bell size={19} />
                {unread > 0 && (
                  <span className="absolute top-2.5 right-2.5 size-2 rounded-full bg-[#70243c] ring-2 ring-white" />
                )}
              </IconButton>
              {menu === "notices" && (
                <div
                  className={`${panel} absolute top-full right-[-44px] w-[min(330px,calc(100vw-1rem))] p-3 sm:right-0`}
                >
                  <div className="flex items-center justify-between">
                    <strong>Notifications</strong>
                    <Button variant="ghost" onClick={() => go("Notifications")}>
                      View all
                    </Button>
                  </div>
                  {!notices.length && <Empty title="No notifications" />}
                  {notices.slice(0, 3).map((n) => (
                    <NoticeRow key={n.id} n={n} click={() => follow(n)} />
                  ))}
                </div>
              )}
            </div>
            <span className="hidden h-7 w-px bg-[#e9e3dc] sm:block" />
            <div className="relative">
              <button
                aria-label="Profile menu"
                aria-expanded={menu === "profile"}
                onClick={() => setMenu(menu === "profile" ? null : "profile")}
                className="flex min-h-11 items-center gap-2 rounded-lg px-1.5 hover:bg-[#f8f6f0]"
              >
                <Avatar image={profile.image} name={profile.name} size="size-8" />
                <span className="hidden text-left md:block">
                  <strong className="block text-sm">{profile.name}</strong>
                  <span className="block text-xs text-[#645b57]">{role}</span>
                </span>
                <ChevronDown size={14} className="hidden text-[#645b57] md:block" />
              </button>
              {menu === "profile" && (
                <div className={`${panel} absolute top-full right-0 grid w-44 gap-1 p-2`}>
                  <Button variant="ghost" onClick={() => go("My Profile")}>
                    <Settings size={16} /> My profile
                  </Button>
                  <Button variant="ghost" onClick={signOut}>
                    <LogOut size={16} /> Sign out
                  </Button>
                </div>
              )}
            </div>
          </div>
        </header>
        <main
          key={page}
          className="mx-auto grid max-w-[1550px] staff-enter gap-5 px-4 pt-6 pb-24 sm:px-6 sm:pt-7 lg:pb-8 xl:px-8"
        >
          {render()}
          <footer className="flex flex-wrap justify-between gap-2 border-t border-[#e9e3dc] pt-4 text-xs text-[#645b57]">
            <span>BookifyKE Team Portal · {BUSINESS}</span>
            <span>{zone}</span>
          </footer>
        </main>
      </div>
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-[#e9e3dc] bg-white px-1 pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        {[
          { name: "Overview", label: "Overview", icon: LayoutGrid },
          { name: "My Appointments", label: "Bookings", icon: ClipboardList },
          { name: "My Calendar", label: "Calendar", icon: CalendarRange },
          { name: "Notifications", label: "Alerts", icon: Bell },
          { name: "More", label: "More", icon: Menu },
        ].map(({ name, label, icon: Icon }) => (
          <button
            key={name}
            aria-current={page === name ? "page" : undefined}
            aria-expanded={name === "More" ? more : undefined}
            onClick={() => (name === "More" ? setMore(true) : go(name))}
            className={`grid min-h-14 justify-items-center content-center gap-0.5 rounded-lg text-xs font-bold ${
              page === name ? "bg-[#f6edf0] text-[#70243c]" : "text-[#645b57]"
            }`}
          >
            <Icon size={18} />
            {label}
          </button>
        ))}
      </nav>
      {more && (
        <Dialog title="Staff workspace" onClose={() => setMore(false)}>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {pageNames.map((p) => (
              <Button key={p} onClick={() => go(p)}>
                {p}
              </Button>
            ))}
            <Button onClick={signOut}>Sign out</Button>
          </div>
        </Dialog>
      )}
      {search !== null && (
        <Dialog title="Search workspace" onClose={() => setSearch(null)}>
          <SearchBox
            value={search}
            onChange={setSearch}
            placeholder="Search pages, customers or services"
          />
          <div className="mt-3 grid gap-1">
            {pageNames
              .filter((p) => p.toLowerCase().includes(search.toLowerCase()))
              .slice(0, 6)
              .map((p) => (
                <Button
                  className="justify-between"
                  key={p}
                  onClick={() => {
                    go(p);
                    setSearch(null);
                  }}
                >
                  {p}
                  <ChevronRight size={15} />
                </Button>
              ))}
            {search.trim() && (
              <AppointmentRows
                items={appointments
                  .filter((a) =>
                    `${customers[a.customer].name} ${services[a.service].name}`
                      .toLowerCase()
                      .includes(search.trim().toLowerCase()),
                  )
                  .sort((a, b) => ordered(b, a))
                  .slice(0, 5)}
                open={open}
              />
            )}
          </div>
        </Dialog>
      )}
      {activeAppointment && (
        <Dialog title="Appointment details" drawer onClose={() => select(null)}>
          <div className="grid gap-5">
            <div className="flex items-center gap-3">
              <Avatar customer={activeAppointment.customer} size="size-12" />
              <div className="flex-1">
                <h3 className="text-lg font-bold">{customers[activeAppointment.customer].name}</h3>
                <span className="text-[#645b57]">{services[activeAppointment.service].name}</span>
              </div>
              <Badge>{activeAppointment.status}</Badge>
            </div>
            <div className={`${panel} grid gap-2 bg-[#f8f6f0] p-4`}>
              <p>
                <strong>Date:</strong> {formatDay(activeAppointment.date)}
              </p>
              <p>
                <strong>Time:</strong> {showTime(activeAppointment.time)} –{" "}
                {showTime(activeAppointment.end)} {zone}
              </p>
              <p>Duration · {activeAppointment.duration} minutes</p>
              <Badge>{activeAppointment.paid ? "Paid" : "Unpaid"}</Badge>
            </div>
            {activeAppointment.notes && (
              <Section title="Appointment notes">
                <p className="px-5 pb-5">{activeAppointment.notes}</p>
              </Section>
            )}
            <div className="flex flex-wrap gap-2">
              {activeAppointment.status === "Pending" && (
                <Button onClick={() => change(activeAppointment.id, "Confirmed")}>
                  Confirm appointment
                </Button>
              )}
              {activeAppointment.status === "Confirmed" && (
                <Button onClick={() => change(activeAppointment.id, "Arrived")}>Mark as arrived</Button>
              )}
              {activeAppointment.status === "Arrived" && (
                <Button variant="primary" onClick={() => change(activeAppointment.id, "Completed")}>
                  Complete appointment
                </Button>
              )}
              {active(activeAppointment) && (
                <Button onClick={() => setConfirm({ id: activeAppointment.id, status: "No-show" })}>
                  Mark as no-show
                </Button>
              )}
              <Button
                onClick={() =>
                  void mutate("/staff/appointments/" + activeAppointment.id, "PATCH", {
                    paymentStatus: activeAppointment.paid ? "unpaid" : "paid",
                  })
                }
              >
                {activeAppointment.paid ? "Mark unpaid" : "Mark paid"}
              </Button>
            </div>
            <Section title="Relevant appointment history">
              <AppointmentRows
                items={appointments
                  .filter(
                    (a) =>
                      a.customer === activeAppointment.customer &&
                      a.id !== activeAppointment.id &&
                      a.date <= activeAppointment.date &&
                      done(a),
                  )
                  .sort((a, b) => ordered(b, a))}
                open={open}
              />
            </Section>
          </div>
        </Dialog>
      )}
      {confirm && (
        <Dialog title={"Mark as no-show?"} onClose={() => setConfirm(null)}>
          <p className="text-[#645b57]">This updates the appointment status for you and your manager.</p>
          <div className="mt-5 flex flex-wrap justify-end gap-2">
            <Button onClick={() => setConfirm(null)}>Keep appointment</Button>
            <Button variant="primary" onClick={() => change(confirm.id, confirm.status)}>
              Confirm
            </Button>
          </div>
        </Dialog>
      )}
      {failure && (
        <Dialog title="Changes could not be saved" onClose={() => setFailure("")}>
          <p role="alert">{failure}</p>
        </Dialog>
      )}
      {toast && (
        <div
          role="status"
          className="fixed right-3 bottom-[70px] z-50 flex max-w-[calc(100vw-1.5rem)] items-center gap-2 rounded-xl bg-[#252321] py-1 pl-4 pr-1 text-white shadow-lg lg:bottom-5"
        >
          <Check size={17} className="shrink-0" />
          {toast}
          <IconButton label="Dismiss notification" className="text-white" onClick={() => setToast("")}>
            <X size={17} />
          </IconButton>
        </div>
      )}
    </div>
  );
}
