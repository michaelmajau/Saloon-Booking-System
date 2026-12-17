import "./landing.css";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from "react";

const burgundy = "#70263e";
const ease = [0.22, 1, 0.36, 1] as const;

type ButtonProps = {
  children: ReactNode;
  href?: string;
  secondary?: boolean;
  className?: string;
  onClick?: () => void;
};

function Arrow() {
  return (
    <span className="button-arrow" aria-hidden="true">
      →
    </span>
  );
}

function Button({ children, href = "#", secondary, className = "", onClick }: ButtonProps) {
  const reduce = useReducedMotion();
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const Component = motion.a;

  const move = (event: ReactMouseEvent<HTMLAnchorElement>) => {
    if (reduce || matchMedia("(max-width: 900px), (pointer: coarse), (hover: none)").matches)
      return;
    const box = event.currentTarget.getBoundingClientRect();
    setOffset({
      x: (event.clientX - box.left - box.width / 2) * 0.12,
      y: (event.clientY - box.top - box.height / 2) * 0.12,
    });
  };

  return (
    <Component
      href={href}
      onClick={onClick}
      onMouseMove={move}
      onMouseLeave={() => setOffset({ x: 0, y: 0 })}
      animate={offset}
      transition={{ type: "spring", stiffness: 320, damping: 24 }}
      whileTap={reduce ? undefined : { scale: 0.975 }}
      className={`button ${secondary ? "button-secondary" : "button-primary"} ${className}`}
    >
      <span>{children}</span>
      <Arrow />
    </Component>
  );
}

function Reveal({
  children,
  className = "",
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={reduce ? false : { opacity: 0, y: 42, filter: "blur(6px)" }}
      whileInView={reduce ? undefined : { opacity: 1, y: 0, filter: "blur(0px)" }}
      viewport={{ once: true, amount: 0.1 }}
      transition={{ duration: 0.72, delay, ease }}
    >
      {children}
    </motion.div>
  );
}

function Brand() {
  return (
    <a href="#top" className="brand" aria-label="BookifyKE home">
      <img src="/bookify-marketing/assets/fca73.svg" alt="" />
      <span>
        Bookify<span>KE</span>
      </span>
    </a>
  );
}

const navItems = [
  ["Product", "features"],
  ["Solutions", "solutions"],
  ["Integrations", "integration"],
  ["Pricing", "pricing"],
  ["Resources", "faq"],
];

function Navigation() {
  const [open, setOpen] = useState(false);

  return (
    <header className="nav">
      <Brand />
      <nav className="nav-links" aria-label="Main navigation">
        {navItems.map(([label, id]) => (
          <a key={id} href={`#${id}`}>
            {label}
          </a>
        ))}
      </nav>
      <div className="nav-actions">
        <a className="login-link" href="/dashboard/overview">
          Log in
        </a>
        <Button href="/business/register">Get Started</Button>
      </div>
      <button
        className="menu-button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-label={open ? "Close menu" : "Open menu"}
      >
        <span />
        <span />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            className="mobile-menu"
            initial={{ opacity: 0, y: -12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: 0.22, ease }}
          >
            {navItems.map(([label, id]) => (
              <a key={id} href={`#${id}`} onClick={() => setOpen(false)}>
                {label}
                <Arrow />
              </a>
            ))}
            <a href="/dashboard/overview">Log in</a>
            <Button href="/business/register">Get Started</Button>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}

type View = "Overview" | "Appointments" | "Calendar" | "Team" | "Customers" | "Analytics";
const views: View[] = ["Overview", "Appointments", "Calendar", "Team", "Customers", "Analytics"];

const appointments = [
  { time: "09:00", name: "Amina N.", service: "Wash & style", staff: "Faith" },
  { time: "10:30", name: "Joy K.", service: "Gel manicure", staff: "Wanjiku" },
  { time: "12:00", name: "Leah M.", service: "Classic cut", staff: "Brian" },
  { time: "14:30", name: "Njeri W.", service: "Braids consultation", staff: "Faith" },
];

function Bars({ large = false }: { large?: boolean }) {
  const heights = [32, 50, 42, 65, 53, 82, 69, 91, 74, 100, 86, 108];
  return (
    <div className={`bars ${large ? "bars-large" : ""}`} aria-label="Sample revenue chart">
      {heights.map((height, index) => (
        <motion.span
          key={index}
          initial={{ scaleY: 0 }}
          whileInView={{ scaleY: 1 }}
          viewport={{ once: true }}
          transition={{ delay: index * 0.045, duration: 0.48, ease }}
          style={{ height: `${height}%` }}
          className={index === heights.length - 1 ? "active" : ""}
        />
      ))}
    </div>
  );
}

function OverviewView() {
  return (
    <div className="overview-grid">
      <div className="metric">
        <small>Today’s bookings</small>
        <strong>12</strong>
        <span>3 more than yesterday</span>
      </div>
      <div className="metric">
        <small>This month</small>
        <strong>KSh 148,500</strong>
        <span>+18.4% from October</span>
      </div>
      <div className="metric">
        <small>Returning clients</small>
        <strong>68%</strong>
        <span>Healthy retention</span>
      </div>
      <div className="chart-panel">
        <div>
          <small>Revenue overview · Sample data</small>
          <strong>KSh 148,500</strong>
        </div>
        <Bars large />
      </div>
      <div className="today-panel">
        <small>NEXT UP</small>
        {appointments.slice(0, 3).map((item) => (
          <AppointmentRow key={item.time} {...item} />
        ))}
      </div>
    </div>
  );
}

function AppointmentRow({ time, name, service, staff }: (typeof appointments)[number]) {
  return (
    <div className="appointment-row">
      <span>{time}</span>
      <div>
        <strong>{name}</strong>
        <small>{service}</small>
      </div>
      <em>{staff}</em>
    </div>
  );
}

function AppointmentsView() {
  return (
    <div className="list-view">
      <div className="view-heading">
        <div>
          <small>TUESDAY, 24 NOVEMBER</small>
          <h3>Appointments</h3>
        </div>
        <button>+ New appointment</button>
      </div>
      {appointments.map((item) => (
        <AppointmentRow key={item.time} {...item} />
      ))}
    </div>
  );
}

function CalendarView() {
  return (
    <div className="calendar-view">
      <div className="view-heading">
        <div>
          <small>TEAM CALENDAR</small>
          <h3>Tuesday, 24 November</h3>
        </div>
        <span>Today</span>
      </div>
      <div className="calendar-columns">
        {["Faith", "Brian", "Wanjiku"].map((person, i) => (
          <div key={person}>
            <strong>{person}</strong>
            {appointments
              .filter((_, j) => j % 3 === i)
              .map((item) => (
                <motion.div layout key={item.time} className="calendar-event">
                  <small>{item.time}</small>
                  <b>{item.service}</b>
                  <span>{item.name}</span>
                </motion.div>
              ))}
          </div>
        ))}
      </div>
    </div>
  );
}

function TeamView() {
  return (
    <div className="cards-view">
      <div className="view-heading">
        <div>
          <small>TEAM MANAGEMENT</small>
          <h3>Your team</h3>
        </div>
        <button>+ Add team member</button>
      </div>
      {[
        ["Faith W.", "Lead stylist", "Available"],
        ["Brian O.", "Barber", "On shift"],
        ["Wanjiku M.", "Nail artist", "Available"],
      ].map(([name, role, status], i) => (
        <div className="person-card" key={name}>
          <span>{name[0]}</span>
          <div>
            <strong>{name}</strong>
            <small>{role}</small>
          </div>
          <em className={i === 1 ? "busy" : ""}>{status}</em>
        </div>
      ))}
    </div>
  );
}

function CustomersView() {
  return (
    <div className="list-view">
      <div className="view-heading">
        <div>
          <small>CUSTOMER DIRECTORY</small>
          <h3>Customers</h3>
        </div>
        <button>+ Add customer</button>
      </div>
      {[
        ["Amina N.", "8 visits", "Wash & style"],
        ["Joy K.", "5 visits", "Gel manicure"],
        ["Leah M.", "3 visits", "Classic cut"],
        ["Njeri W.", "6 visits", "Braids consultation"],
      ].map(([name, visits, favourite]) => (
        <div className="customer-row" key={name}>
          <span>{name[0]}</span>
          <div>
            <strong>{name}</strong>
            <small>{visits}</small>
          </div>
          <em>{favourite}</em>
        </div>
      ))}
    </div>
  );
}

function AnalyticsView() {
  return (
    <div className="analytics-view">
      <div className="view-heading">
        <div>
          <small>BUSINESS PERFORMANCE</small>
          <h3>Analytics</h3>
        </div>
        <span>This month</span>
      </div>
      <div className="analytics-metrics">
        <div>
          <small>Revenue</small>
          <strong>KSh 148,500</strong>
        </div>
        <div>
          <small>Appointments</small>
          <strong>126</strong>
        </div>
        <div>
          <small>Avg. booking</small>
          <strong>KSh 1,178</strong>
        </div>
      </div>
      <Bars large />
    </div>
  );
}

function Dashboard({ compact = false }: { compact?: boolean }) {
  const [view, setView] = useState<View>("Overview");
  return (
    <div className={`dashboard ${compact ? "dashboard-compact" : ""}`}>
      <aside>
        <Brand />
        {views.map((item) => (
          <button
            className={view === item ? "selected" : ""}
            key={item}
            onClick={() => setView(item)}
          >
            <span>{item[0]}</span>
            {item}
          </button>
        ))}
        <div className="profile">
          <span>F</span>
          <div>
            <b>Faith W.</b>
            <small>Zuri Beauty</small>
          </div>
        </div>
      </aside>
      <div className="dashboard-main">
        <div className="dashboard-top">
          <div>
            <small>ZURI BEAUTY STUDIO</small>
            <strong>{view}</strong>
          </div>
          <button aria-label="Notifications">2</button>
        </div>
        <AnimatePresence mode="wait">
          <motion.div
            key={view}
            className="dashboard-content"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2, ease }}
          >
            {view === "Overview" && <OverviewView />}
            {view === "Appointments" && <AppointmentsView />}
            {view === "Calendar" && <CalendarView />}
            {view === "Team" && <TeamView />}
            {view === "Customers" && <CustomersView />}
            {view === "Analytics" && <AnalyticsView />}
          </motion.div>
        </AnimatePresence>
      </div>
      {!compact && (
        <div className="dashboard-tabs" aria-label="Dashboard views">
          {views.map((item) => (
            <button
              key={item}
              onClick={() => setView(item)}
              className={view === item ? "selected" : ""}
            >
              {item}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function Hero() {
  const reduce = useReducedMotion();
  const heroRef = useRef<HTMLElement>(null);
  const [pointer, setPointer] = useState({ x: 50, y: 42, nx: 0, ny: 0 });
  const onMove = (event: ReactMouseEvent<HTMLElement>) => {
    if (reduce || matchMedia("(max-width: 900px), (pointer: coarse), (hover: none)").matches)
      return;
    const box = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - box.left;
    const y = event.clientY - box.top;
    setPointer({
      x: (x / box.width) * 100,
      y: (y / box.height) * 100,
      nx: x / box.width - 0.5,
      ny: y / box.height - 0.5,
    });
  };
  const reset = () => setPointer({ x: 50, y: 42, nx: 0, ny: 0 });
  return (
    <section
      id="top"
      ref={heroRef}
      className="hero"
      onMouseMove={onMove}
      onMouseLeave={reset}
      style={{ "--mx": `${pointer.x}%`, "--my": `${pointer.y}%` } as React.CSSProperties}
    >
      <div className="hero-grid" />
      <div className="hero-copy">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, ease }}
          className="eyebrow"
        >
          BUILT FOR KENYAN BEAUTY BUSINESSES
        </motion.div>
        <motion.h1
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65, delay: 0.06, ease }}
        >
          More bookings.
          <br />
          Less admin.
          <br />
          <span>Better business.</span>
        </motion.h1>
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.6, delay: 0.18 }}
        >
          BookifyKE brings bookings, customers, staff and insights into one calm workspace —
          designed for the way beauty businesses work.
        </motion.p>
        <motion.div
          className="hero-actions"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.28 }}
        >
          <Button href="/business/register">Get Started</Button>
          <Button href="#showcase" secondary>
            View Demo
          </Button>
        </motion.div>
        <small className="hero-note">No credit card required · Setup in minutes</small>
      </div>
      <motion.div
        className="hero-product"
        animate={
          reduce
            ? undefined
            : {
                x: pointer.nx * 12,
                y: pointer.ny * 8,
                rotateX: pointer.ny * -3.5,
                rotateY: pointer.nx * 4.5,
              }
        }
        transition={{ type: "spring", stiffness: 90, damping: 18, mass: 0.8 }}
      >
        <Dashboard compact />
        <motion.div
          className="float-card float-booking"
          animate={reduce ? undefined : { x: pointer.nx * -25, y: pointer.ny * -18 }}
          transition={{ type: "spring", stiffness: 75, damping: 18 }}
        >
          <span>✓</span>
          <div>
            <b>Booking confirmed</b>
            <small>Amina · Today at 10:00</small>
          </div>
        </motion.div>
        <motion.div
          className="float-card float-revenue"
          animate={reduce ? undefined : { x: pointer.nx * 30, y: pointer.ny * 20 }}
          transition={{ type: "spring", stiffness: 65, damping: 17 }}
        >
          <small>THIS MONTH</small>
          <b>KSh 148,500</b>
          <em>↑ 18.4%</em>
        </motion.div>
      </motion.div>
    </section>
  );
}

type IconName =
  | "scissors"
  | "person"
  | "wellness"
  | "nails"
  | "sparkle"
  | "brush"
  | "booking"
  | "team"
  | "customer"
  | "analytics"
  | "reminder"
  | "calendar"
  | "link"
  | "code";

function LineIcon({ name }: { name: IconName }) {
  const common = {
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true">
      {name === "scissors" && (
        <g {...common}>
          <circle cx="8" cy="9" r="4" />
          <circle cx="8" cy="23" r="4" />
          <path d="m11 12 14 14M11 20 25 6" />
        </g>
      )}
      {name === "person" && (
        <g {...common}>
          <circle cx="16" cy="10" r="6" />
          <path d="M7 27c.7-6 4-9 9-9s8.3 3 9 9" />
        </g>
      )}
      {name === "wellness" && (
        <g {...common}>
          <circle cx="16" cy="8" r="3" />
          <circle cx="10" cy="12" r="3" />
          <circle cx="22" cy="12" r="3" />
          <path d="M16 11v16m0-8c-5-1-8 1-8 5 4 2 7 1 8-1m0-4c5-1 8 1 8 5-4 2-7 1-8-1" />
        </g>
      )}
      {name === "nails" && (
        <g {...common}>
          <path d="M10 15V7c0-2 3-2 3 0v6-8c0-2 3-2 3 0v8-7c0-2 3-2 3 0v8-5c0-2 3-2 3 0v9c0 6-3 10-9 10-4 0-7-2-9-6l-2-5c-.7-2 2-3 3-1l3 4" />
        </g>
      )}
      {name === "sparkle" && (
        <g {...common}>
          <path d="m16 4 2.4 7.6L26 14l-7.6 2.4L16 24l-2.4-7.6L6 14l7.6-2.4L16 4Z" />
          <path d="m25 4 .8 2.2L28 7l-2.2.8L25 10l-.8-2.2L22 7l2.2-.8L25 4Z" />
        </g>
      )}
      {name === "brush" && (
        <g {...common}>
          <path d="M8 24c2 0 3-1 3-3 0-1 1-2 2-2 2 0 4 2 4 4 0 4-3 6-7 6-3 0-5-2-5-4 0-1 1-1 3-1Z" />
          <path d="m14 18 9-12c2-3 6 0 4 3L17 21" />
        </g>
      )}
      {name === "booking" && (
        <g {...common}>
          <rect x="5" y="7" width="22" height="21" rx="3" />
          <path d="M10 4v6m12-6v6M5 13h22m-16 7 3 3 7-7" />
        </g>
      )}
      {name === "team" && (
        <g {...common}>
          <circle cx="12" cy="10" r="4" />
          <circle cx="23" cy="12" r="3" />
          <path d="M4 26c0-6 3-9 8-9s8 3 8 9m1-7c4 0 7 2 7 7" />
        </g>
      )}
      {name === "customer" && (
        <g {...common}>
          <rect x="6" y="5" width="20" height="23" rx="2" />
          <circle cx="16" cy="13" r="4" />
          <path d="M10 24c1-4 3-6 6-6s5 2 6 6M11 5V2h10v3" />
        </g>
      )}
      {name === "analytics" && (
        <g {...common}>
          <path d="M5 27V16m7 11V11m7 16V17m7 10V6M4 13l7-5 7 4 8-9" />
        </g>
      )}
      {name === "reminder" && (
        <g {...common}>
          <path d="M7 22h18l-3-4v-6a6 6 0 0 0-12 0v6l-3 4Zm6 4c1 3 5 3 6 0" />
        </g>
      )}
      {name === "calendar" && (
        <g {...common}>
          <rect x="5" y="7" width="22" height="21" rx="3" />
          <path d="M10 4v6m12-6v6M5 13h22M10 18h3m4 0h3m-10 5h3m4 0h3" />
        </g>
      )}
      {name === "link" && (
        <g {...common}>
          <path d="m13 20-2 2a5 5 0 0 1-7-7l5-5a5 5 0 0 1 7 0m3 2 2-2a5 5 0 0 1 7 7l-5 5a5 5 0 0 1-7 0m-6-6h12" />
        </g>
      )}
      {name === "code" && (
        <g {...common}>
          <path d="m11 8-7 8 7 8m10-16 7 8-7 8M19 5l-6 22" />
        </g>
      )}
    </svg>
  );
}

const industries: { title: string; body: string; icon: IconName }[] = [
  { title: "Hair salons", body: "Every chair, every appointment.", icon: "scissors" },
  { title: "Barbershops", body: "Keep your day looking sharp.", icon: "person" },
  { title: "Spas & wellness centres", body: "More calm. Less coordination.", icon: "wellness" },
  { title: "Nail studios", body: "A polished booking experience.", icon: "nails" },
  { title: "Beauty professionals", body: "Make time for your craft.", icon: "sparkle" },
  { title: "Independent stylists", body: "Your business, on your terms.", icon: "brush" },
];

const features: { title: string; body: string; icon: IconName; preview?: string }[] = [
  {
    title: "Bookings that never clock out",
    body: "Let customers book available appointments online, 24 hours a day.",
    icon: "booking",
    preview: "booking",
  },
  {
    title: "Your team, in sync",
    body: "Manage staff, schedules and availability without the back-and-forth.",
    icon: "team",
  },
  {
    title: "Know every customer",
    body: "Keep customer profiles and appointment history in one place.",
    icon: "customer",
  },
  {
    title: "See the bigger picture",
    body: "Understand your revenue and business performance with clear reporting.",
    icon: "analytics",
    preview: "analytics",
  },
  {
    title: "A helpful heads-up",
    body: "Automated appointment reminders keep customers in the loop.",
    icon: "reminder",
    preview: "reminder",
  },
  {
    title: "A calendar that connects",
    body: "Keep your schedule connected with Google Calendar integration.",
    icon: "calendar",
  },
  {
    title: "Your own booking page",
    body: "Share a personalized booking link that puts your business first.",
    icon: "link",
  },
  {
    title: "Fits right into your website",
    body: "Turn website visitors into appointments with a simple Book Now button.",
    icon: "code",
  },
];

function FeaturePreview({ type, active }: { type?: string; active: boolean }) {
  const reduce = useReducedMotion();
  if (type === "booking")
    return (
      <div className="feature-slots" aria-label="New appointment product preview">
        {Array.from({ length: 14 }).map((_, i) => (
          <motion.i
            key={i}
            animate={active && i === 9 ? { backgroundColor: ["#59514e", burgundy, "#59514e"] } : {}}
            transition={{ duration: 1.2 }}
            className={i === 9 ? "active" : ""}
          />
        ))}
        <small>New appointment · Product preview</small>
      </div>
    );
  if (type === "analytics")
    return (
      <div className="feature-bars" aria-label="Live revenue product preview">
        {[42, 70, 54, 82, 65].map((height, i) => (
          <motion.i
            key={height}
            initial={{ scaleY: 0 }}
            whileInView={{ scaleY: 1 }}
            animate={reduce ? undefined : { scaleY: [0.55, 1, 0.72, 0.9] }}
            transition={{
              delay: i * 0.09,
              duration: 2.4 + i * 0.16,
              repeat: Infinity,
              repeatType: "mirror",
              ease: "easeInOut",
            }}
            style={{ height }}
          />
        ))}
        <small>Live revenue · Product preview</small>
      </div>
    );
  if (type === "reminder")
    return (
      <motion.div
        className="feature-confirmation"
        animate={active ? { x: [8, 0], opacity: [0.6, 1] } : {}}
      >
        <LineIcon name="reminder" />
        <span>Appointment confirmed · Sarah M., 09:00</span>
      </motion.div>
    );
  return (
    <div className="feature-pulse" aria-hidden="true">
      <motion.i animate={active ? { width: ["28%", "100%"] } : { width: "28%" }} />
    </div>
  );
}

function FeatureCard({ feature }: { feature: (typeof features)[number] }) {
  const [active, setActive] = useState(false);
  return (
    <motion.article
      className="feature-card"
      onHoverStart={() => setActive(true)}
      onHoverEnd={() => setActive(false)}
      onTap={() => setActive(!active)}
      whileHover={{ y: -4 }}
      transition={{ duration: 0.2 }}
    >
      <motion.div className="feature-icon" animate={active ? { y: -3, color: "#d98ba5" } : {}}>
        <LineIcon name={feature.icon} />
      </motion.div>
      <h3>{feature.title}</h3>
      <p>{feature.body}</p>
      <FeaturePreview type={feature.preview} active={active} />
    </motion.article>
  );
}

function SectionHeading({
  eyebrow,
  title,
  body,
}: {
  eyebrow: string;
  title: string;
  body?: string;
}) {
  return (
    <Reveal className="section-heading">
      <span>{eyebrow}</span>
      <h2>{title}</h2>
      {body && <p>{body}</p>}
    </Reveal>
  );
}

function Industries() {
  return (
    <section id="solutions" className="section section-warm">
      <Reveal className="solutions-heading">
        <span>FOR THE PEOPLE WHO MAKE PEOPLE FEEL GOOD</span>
        <h2>
          Your craft. Your ambition.
          <br />
          Your kind of platform.
        </h2>
        <p>From your first client to a full team, BookifyKE fits the way you work.</p>
      </Reveal>
      <div className="industry-grid">
        {industries.map((industry, i) => (
          <Reveal key={industry.title} delay={i * 0.055}>
            <motion.article
              className="industry-card"
              whileHover={{ y: -6 }}
              whileTap={{ scale: 0.985 }}
            >
              <motion.div
                className="industry-icon"
                whileHover={{ rotate: -4, scale: 1.06 }}
                transition={{ type: "spring", stiffness: 260, damping: 18 }}
              >
                <LineIcon name={industry.icon} />
              </motion.div>
              <h3>{industry.title}</h3>
              <p>{industry.body}</p>
            </motion.article>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

function Features() {
  return (
    <section id="features" className="section features-section">
      <Reveal className="features-heading">
        <div>
          <span>LESS BUSYWORK. MORE BUSINESS.</span>
          <h2>
            Everything you need.
            <br />
            Nothing in your way.
          </h2>
        </div>
        <p>
          Replace scattered messages, paper diaries and spreadsheets with one connected workspace.
        </p>
      </Reveal>
      <div className="feature-grid">
        {features.map((feature, i) => (
          <Reveal key={feature.title} delay={(i % 4) * 0.07}>
            <FeatureCard feature={feature} />
          </Reveal>
        ))}
      </div>
    </section>
  );
}

function ThreeSteps() {
  const setupSteps = [
    {
      number: "01",
      title: "Create your business account.",
      body: "Give your business a home on BookifyKE.",
      preview: (
        <>
          <small>BUSINESS NAME</small>
          <strong>Zuri Beauty Studio</strong>
        </>
      ),
    },
    {
      number: "02",
      title: "Customize your services, team and availability.",
      body: "Set up your business, your way.",
      preview: (
        <div className="setup-checks">
          <span>Services ✓</span>
          <span>Team ✓</span>
          <span>Availability ✓</span>
        </div>
      ),
    },
    {
      number: "03",
      title: "Share your booking link and start accepting appointments.",
      body: "Make the next booking a little easier.",
      preview: (
        <>
          <small>YOUR BOOKING LINK IS READY</small>
          <strong>Share it. Get booked. →</strong>
        </>
      ),
    },
  ];
  return (
    <section id="how-it-works" className="section three-steps">
      <Reveal className="three-steps-heading">
        <span>A FRESH START, WITHOUT THE FRICTION</span>
        <h2>From setup to your first booking.</h2>
      </Reveal>
      <div className="three-step-grid">
        {setupSteps.map((item, index) => (
          <Reveal key={item.number} delay={index * 0.1}>
            <article>
              <div className="step-line">
                <span>{item.number}</span>
                <i />
              </div>
              <h3>{item.title}</h3>
              <p>{item.body}</p>
              <div className="step-preview">{item.preview}</div>
            </article>
          </Reveal>
        ))}
      </div>
      <Reveal className="three-step-action" delay={0.18}>
        <Button href="/business/register">Let’s get you set up</Button>
      </Reveal>
    </section>
  );
}

function ProductShowcase() {
  return (
    <section id="showcase" className="section showcase">
      <SectionHeading
        eyebrow="YOUR BUSINESS, AT A GLANCE"
        title="A calmer day. A more connected business."
        body="Explore the BookifyKE workspace. Switch between views to see how every part of the day stays in sync."
      />
      <Reveal className="showcase-dashboard">
        <Dashboard />
      </Reveal>
      <p className="sample-note">
        Product preview · All names, bookings and figures shown are sample data.
      </p>
    </section>
  );
}

const demoSteps = ["Website", "Booking", "Select time", "Confirmed", "Dashboard"];
function IntegrationDemo() {
  const reduce = useReducedMotion();
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(true);
  useEffect(() => {
    if (!playing || reduce) return;
    const timer = window.setInterval(
      () => setStep((value) => (value + 1) % demoSteps.length),
      1800,
    );
    return () => clearInterval(timer);
  }, [playing, reduce]);
  return (
    <section id="demo" className="section integration-section">
      <SectionHeading
        eyebrow="BUILT TO FIT THE BUSINESS YOU ALREADY HAVE"
        title="Your website. Our booking technology."
        body="Let customers book from the website they already know — while every new appointment lands in BookifyKE."
      />
      <Reveal className="integration-demo">
        <div className="demo-toolbar">
          <div>
            {demoSteps.map((item, i) => (
              <button
                className={step === i ? "active" : ""}
                onClick={() => {
                  setStep(i);
                  setPlaying(false);
                }}
                key={item}
              >
                <span>{i + 1}</span>
                {item}
              </button>
            ))}
          </div>
          <button onClick={() => setPlaying(!playing)}>
            {playing ? "Pause" : "Replay"} <span>{playing ? "Ⅱ" : "↻"}</span>
          </button>
        </div>
        <div className="demo-stage">
          <div className="salon-site">
            <div className="browser-bar">
              <i />
              <i />
              <i />
              <span>zuribeauty.co.ke</span>
            </div>
            <div className="salon-image">
              <img src="/bookify-marketing/assets/dfd31.png" alt="" />
              <div>
                <small>ZURI BEAUTY STUDIO</small>
                <h3>Beauty, thoughtfully done.</h3>
                <motion.button
                  animate={
                    step === 0
                      ? {
                          scale: [1, 1.04, 1],
                          boxShadow: [
                            "0 0 0 0 rgba(112,38,62,0)",
                            "0 0 0 9px rgba(112,38,62,.12)",
                            "0 0 0 0 rgba(112,38,62,0)",
                          ],
                        }
                      : {}
                  }
                >
                  Book Now
                </motion.button>
              </div>
            </div>
          </div>
          <div className="connection-line">
            <motion.span animate={{ width: `${Math.max(8, step * 25)}%` }} />
            <i />
          </div>
          <div className="booking-flow">
            <AnimatePresence mode="wait">
              <motion.div
                key={step}
                initial={{ opacity: 0, x: 14 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -14 }}
                transition={{ duration: 0.28, ease }}
              >
                {step <= 1 && (
                  <>
                    <small>BOOKIFYKE</small>
                    <h3>Choose a service</h3>
                    <p>
                      Wash & style <b>60 min</b>
                    </p>
                    <p>
                      Gel manicure <b>45 min</b>
                    </p>
                  </>
                )}
                {step === 2 && (
                  <>
                    <small>CHOOSE A TIME</small>
                    <h3>Tuesday, 24 November</h3>
                    <div className="time-grid">
                      {["09:00", "10:00", "11:30", "14:00"].map((time, i) => (
                        <span className={i === 1 ? "selected" : ""} key={time}>
                          {time}
                        </span>
                      ))}
                    </div>
                  </>
                )}
                {step === 3 && (
                  <div className="confirmation">
                    <span>✓</span>
                    <h3>Booking confirmed</h3>
                    <p>Wash & style · 10:00</p>
                    <small>A confirmation has been sent.</small>
                  </div>
                )}
                {step === 4 && (
                  <>
                    <small>BUSINESS DASHBOARD</small>
                    <h3>New appointment</h3>
                    <AppointmentRow {...appointments[0]} />
                    <div className="added-label">Added just now</div>
                  </>
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
        <p className="sample-note">Product preview · Illustrative flow and sample data</p>
      </Reveal>
    </section>
  );
}

const integrations = [
  {
    status: "Available",
    title: "Google Calendar",
    body: "Keep appointments in sync.",
    icon: "calendar" as IconName,
  },
  {
    status: "Available",
    title: "WhatsApp",
    body: "Share your booking link.",
    icon: "link" as IconName,
  },
  {
    status: "Available",
    title: "Website buttons",
    body: "Add a Book Now button.",
    icon: "code" as IconName,
  },
  {
    status: "Available",
    title: "Email notifications",
    body: "Keep customers informed.",
    icon: "reminder" as IconName,
  },
  {
    status: "Coming soon",
    title: "Inventory management",
    body: "Track products and stock levels.",
    icon: "analytics" as IconName,
  },
  {
    status: "Coming soon",
    title: "M-Pesa",
    body: "Payments, on the roadmap.",
    mark: "M",
  },
];

function Integrations() {
  return (
    <section id="integration" className="section integrations-ecosystem">
      <SectionHeading
        eyebrow="FITS THE WAY YOU ALREADY WORK"
        title="Your favourite tools. A more connected workday."
        body="Bring your calendar, website, inventory and everyday communication into the booking journey."
      />
      <div className="integration-grid">
        {integrations.map((item, index) => (
          <Reveal key={item.title} delay={index * 0.06}>
            <motion.article whileHover={{ y: -5 }}>
              <div className={item.mark ? "mpesa-mark" : ""}>
                {item.mark || <LineIcon name={item.icon!} />}
              </div>
              <span className={item.status === "Available" ? "available" : ""}>{item.status}</span>
              <h3>{item.title}</h3>
              <p>{item.body}</p>
            </motion.article>
          </Reveal>
        ))}
      </div>
      <p className="integration-disclaimer">
        M-Pesa and inventory management are planned and are not available yet. WhatsApp sharing does
        not imply automated WhatsApp messaging.
      </p>
    </section>
  );
}

const plans = [
  {
    name: "Starter",
    monthly: 899,
    annual: 764,
    body: "For independent professionals",
    features: [
      "Online booking page",
      "Customer management",
      "Appointment reminders",
      "Basic reporting",
    ],
  },
  {
    name: "Professional",
    monthly: 2499,
    annual: 2000,
    body: "For growing beauty businesses",
    features: [
      "Everything in Starter",
      "Team management",
      "Advanced analytics",
      "Google Calendar sync",
      "Priority support",
    ],
  },
  {
    name: "Business",
    monthly: 2999,
    annual: 2549,
    body: "For established teams",
    features: [
      "Everything in Professional",
      "Multiple locations",
      "Custom permissions",
      "Advanced reporting",
      "Onboarding support",
    ],
  },
];
function Pricing() {
  const [annual, setAnnual] = useState(false);
  return (
    <section id="pricing" className="section pricing-section">
      <SectionHeading
        eyebrow="A PLAN FOR YOUR NEXT CHAPTER"
        title="Simple pricing. Powerful possibilities."
        body="Choose the support your business needs today, with room for what comes next."
      />
      <div className="pricing-notice">
        Pricing proposal · Prices, subscription features and team limits are not final.
      </div>
      <div className="billing-toggle" role="group" aria-label="Billing frequency">
        <button className={!annual ? "active" : ""} onClick={() => setAnnual(false)}>
          Monthly
        </button>
        <button className={annual ? "active" : ""} onClick={() => setAnnual(true)}>
          Annual <span>Save 13%</span>
        </button>
        <motion.i
          layout
          transition={{ type: "spring", stiffness: 420, damping: 34 }}
          className={annual ? "annual" : ""}
        />
      </div>
      <div className="pricing-grid">
        {plans.map((plan, index) => (
          <Reveal key={plan.name} delay={index * 0.08}>
            <motion.article
              className={`price-card ${index === 1 ? "recommended" : ""}`}
              whileHover={{ y: -7 }}
            >
              <div>
                {index === 1 && <span className="popular">MOST POPULAR</span>}
                <h3>{plan.name}</h3>
                <p>{plan.body}</p>
              </div>
              <div className="price">
                <small>KSh</small>
                <AnimatePresence mode="popLayout">
                  <motion.strong
                    key={annual ? "a" : "m"}
                    initial={{ opacity: 0, y: -8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 8 }}
                    transition={{ duration: 0.2 }}
                  >
                    {annual ? plan.annual : plan.monthly}
                  </motion.strong>
                </AnimatePresence>
                <span>/ month</span>
              </div>
              <small>{annual ? "Billed annually" : "Billed monthly"}</small>
              <Button href="/business/register" secondary={index !== 1}>
                Get Started
              </Button>
              <ul>
                {plan.features.map((item, i) => (
                  <motion.li
                    initial={{ opacity: 0, x: -6 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true }}
                    transition={{ delay: i * 0.06 }}
                    key={item}
                  >
                    <span>✓</span>
                    {item}
                  </motion.li>
                ))}
              </ul>
            </motion.article>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

const faqs = [
  [
    "How do I get started?",
    "Create your business account, add your services and availability, then share your booking link. You can be ready to accept appointments in minutes.",
  ],
  [
    "Do I need a website to use BookifyKE?",
    "No. Every BookifyKE business gets a shareable booking page. If you already have a website, you can connect it with a Book Now button.",
  ],
  [
    "How much does a subscription cost?",
    "The pricing shown above is a proposal and may change before launch. We’ll always communicate final pricing clearly.",
  ],
  [
    "Can I manage my staff and their schedules?",
    "Yes. Professional and Business plans include team schedules, availability and individual workspaces.",
  ],
  [
    "How do customers book online?",
    "Customers choose a service, an available time and confirm their details through your branded booking page.",
  ],
  [
    "Is M-Pesa available?",
    "M-Pesa is planned and is not available yet. Current payment capabilities will be confirmed at launch.",
  ],
];
function FAQ() {
  const [open, setOpen] = useState(0);
  return (
    <section id="faq" className="section faq-section">
      <SectionHeading
        eyebrow="QUESTIONS, SIMPLY ANSWERED"
        title="Your questions. Simply answered."
      />
      <div className="faq-list">
        {faqs.map(([q, a], i) => (
          <motion.div className="faq-item" key={q} layout>
            <button onClick={() => setOpen(open === i ? -1 : i)} aria-expanded={open === i}>
              {q}
              <motion.span animate={{ rotate: open === i ? 45 : 0 }}>+</motion.span>
            </button>
            <AnimatePresence>
              {open === i && (
                <motion.p
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.25 }}
                >
                  {a}
                </motion.p>
              )}
            </AnimatePresence>
          </motion.div>
        ))}
      </div>
    </section>
  );
}

function Footer() {
  return (
    <>
      <section className="final-cta">
        <Reveal>
          <h2>Your business deserves better than a booking notebook.</h2>
          <p>Bring bookings, customers and your team together in one calm workspace.</p>
          <div>
            <Button href="/business/register" className="inverse">
              Get Started
            </Button>
            <Button href="#showcase" secondary className="inverse-secondary">
              Book a Demo
            </Button>
          </div>
        </Reveal>
      </section>
      <footer>
        <Brand />
        <div className="footer-links">
          {navItems.map(([name, id]) => (
            <a href={`#${id}`} key={id}>
              {name}
            </a>
          ))}
          <a href="/dashboard/overview">Log in</a>
          <a href="/business/register">Create account</a>
        </div>
        <p>© 2025 BookifyKE. Built for Kenyan beauty businesses.</p>
      </footer>
    </>
  );
}

export default function LandingPage() {
  return (
    <div className="site-shell bookify-marketing">
      <Navigation />
      <main>
        <Hero />
        <Industries />
        <Features />
        <IntegrationDemo />
        <ProductShowcase />
        <ThreeSteps />
        <Integrations />
        <Pricing />
        <FAQ />
        <Footer />
      </main>
    </div>
  );
}
