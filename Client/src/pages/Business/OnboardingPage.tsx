import {Branding,ContactEditor} from "./Customize";
import "./onboarding.css";
import { Skeleton } from "../../components/Loading";
import { QRCodeCanvas } from "qrcode.react";
import { api } from "../../lib/api";
import { supabase } from "../../lib/supabase";
import { useWebsiteMedia } from "./useWebsiteMedia";
import { GalleryEditor, HeroEditor } from "./WebsiteEditor";
import { StudioFront } from "./StudioFront";
import KenyaMap from "./KenyaMap";
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  BriefcaseBusiness,
  Building2,
  CalendarDays,
  Camera,
  Check,
  CheckCircle2,
  Clock3,
  Copy,
  Eye,
  EyeOff,
  Globe2,
  ImagePlus,
  LoaderCircle,
  LockKeyhole,
  Mail,
  MapPin,
  Palette,
  Phone,
  Plus,
  Save,
  Scissors,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserRound,
  UsersRound,
  WandSparkles,
} from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {

  type Dispatch,
  type ReactNode,
  type SetStateAction,
  useEffect,
  useCallback,
  useRef,
  useState,
} from "react";
import { Link } from "react-router-dom";


const ease = [0.22, 1, 0.36, 1] as const;

type Service = { key:string; id: number; name: string; price: number; duration: number; description: string };
type TeamMember = {
  key:string;
  assigned:number[];
  id: number;
  name: string;
  contact: string;
  role: string;
  specialization: string;
};
type DayHours = { open: boolean; start: string; end: string };
type OnboardingData = {
  customization:Record<string,string>;
  fullName: string;
  email: string;
  phone: string;
  password: string;
  confirmPassword: string;
  terms: boolean;
  categories: string[];
  operation: string;
  businessName: string;
  description: string;
  businessEmail: string;
  businessPhone: string;
  whatsapp: string;
  website: string;
  instagram: string;
  logo: string;
  cover: string;
  country: string;
  county: string;
  area: string;
  town: string;
  subCounty: string;
  estate: string;
  road: string;
  building: string;
  floor: string;
  landmark: string;
  privateAddress: boolean;
  services: Service[];
  teamSize: string;
  team: TeamMember[];
  hours: Record<string, DayHours>;
  interval: string;
  buffer: string;
  brandColor: string;
  welcome: string;
  slug: string;
  plan: string;
  annual: boolean;
};

const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const defaultHours = Object.fromEntries(
  days.map((day) => [day, { open: day !== "Sunday", start: "09:00", end: "18:00" }]),
);
const initialData: OnboardingData = {
  customization:{},
  fullName: "",
  email: "",
  phone: "+254 ",
  password: "",
  confirmPassword: "",
  terms: false,
  categories: [],
  operation: "Physical location",
  businessName: "",
  description: "",
  businessEmail: "",
  businessPhone: "+254 ",
  whatsapp: "+254 ",
  website: "",
  instagram: "",
  logo: "",
  cover: "",
  country: "Kenya",
  county: "",
  area: "",
  town: "",
  subCounty: "",
  estate: "",
  road: "",
  building: "",
  floor: "",
  landmark: "",
  privateAddress: false,
  services: [],
  teamSize: "Just me",
  team: [],
  hours: defaultHours,
  interval: "30 minutes",
  buffer: "10 minutes",
  brandColor: "#70263E",
  welcome: "Welcome — book a time that works for you.",
  slug: "",
  plan: "Professional",
  annual: false,
};

const steps = [
  "Account",
  "Business type",
  "Business profile",
  "Location",
  "Services",
  "Team",
  "Hours",
  "Booking page",
  "Subscription",
  "Complete",
];

function Field({
  label,
  name,
  value,
  onChange,
  type = "text",
  placeholder,
  optional,
  icon,
  error,
}: {
  label: string;
  name: keyof OnboardingData;
  value: string;
  onChange: (name: keyof OnboardingData, value: string | boolean) => void;
  type?: string;
  placeholder?: string;
  optional?: boolean;
  icon?: ReactNode;
  error?: string;
}) {
  return (
    <label className={`ob-field ${error ? "has-error" : ""}`}>
      <span>
        {label} {optional && <em>Optional</em>}
      </span>
      <div>
        {icon}
        <input
          name={name}
          value={value}
          onChange={(event) => onChange(name, event.target.value)}
          type={type}
          placeholder={placeholder}
          aria-invalid={Boolean(error)}
        />
        {value && !error && <CheckCircle2 className="field-valid" />}
      </div>
      <AnimatePresence>
        {error && (
          <motion.small initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }}>
            {error}
          </motion.small>
        )}
      </AnimatePresence>
    </label>
  );
}

function PasswordField({
  label,
  name,
  value,
  onChange,
  error,
}: {
  label: string;
  name: "password" | "confirmPassword";
  value: string;
  onChange: (name: keyof OnboardingData, value: string | boolean) => void;
  error?: string;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <label className={`ob-field ${error ? "has-error" : ""}`}>
      <span>{label}</span>
      <div>
        <LockKeyhole />
        <input
          name={name}
          value={value}
          onChange={(event) => onChange(name, event.target.value)}
          type={visible ? "text" : "password"}
          placeholder="At least 8 characters"
          aria-invalid={Boolean(error)}
        />
        <button
          type="button"
          onClick={() => setVisible(!visible)}
          aria-label="Show or hide password"
        >
          {visible ? <EyeOff /> : <Eye />}
        </button>
      </div>
      {error && <small>{error}</small>}
    </label>
  );
}

function AccountStep({
  data,
  update,
  errors,
}: {
  data: OnboardingData;
  update: (name: keyof OnboardingData, value: string | boolean) => void;
  errors: Record<string, string>;
}) {
  const strength = Math.min(
    4,
    Number(data.password.length >= 8) +
      Number(/[A-Z]/.test(data.password)) +
      Number(/[0-9]/.test(data.password)) +
      Number(/[^A-Za-z0-9]/.test(data.password)),
  );
  return (
    <StepIntro eyebrow="STEP 1 OF 10" title="Let's build something great together.">
      <div className="ob-form-grid">
        <Field
          label="Full name"
          name="fullName"
          value={data.fullName}
          onChange={update}
          icon={<UserRound />}
          error={errors.fullName}
        />
        <Field
          label="Email address"
          name="email"
          value={data.email}
          onChange={update}
          type="email"
          icon={<Mail />}
          error={errors.email}
        />
        <Field
          label="Phone number"
          name="phone"
          value={data.phone}
          onChange={update}
          icon={<Phone />}
          error={errors.phone}
        />
        <div />
        <PasswordField
          label="Password"
          name="password"
          value={data.password}
          onChange={update}
          error={errors.password}
        />
        <PasswordField
          label="Confirm password"
          name="confirmPassword"
          value={data.confirmPassword}
          onChange={update}
          error={errors.confirmPassword}
        />
      </div>
      <div className="strength">
        <div>
          {[1, 2, 3, 4].map((item) => (
            <i className={strength >= item ? "active" : ""} key={item} />
          ))}
        </div>
        <span>{["Add a password", "Weak", "Fair", "Good", "Strong"][strength]}</span>
      </div>
      <label className="check-row">
        <input
          type="checkbox"
          checked={data.terms}
          onChange={(event) => update("terms", event.target.checked)}
        />
        <span>I agree to the Terms of Service and Privacy Policy.</span>
      </label>
      {errors.terms && <p className="inline-error">{errors.terms}</p>}

    </StepIntro>
  );
}

const businessTypes = [
  ["Hair salon", Scissors],
  ["Barbershop", UserRound],
  ["Nail studio", Sparkles],
  ["Spa & wellness centre", WandSparkles],
  ["Beauty studio", Palette],
  ["Makeup artist", Camera],
  ["Massage & therapy", ShieldCheck],
  ["Independent stylist", BriefcaseBusiness],
  ["Other", Plus],
] as const;

function BusinessTypeStep({ data, setData }: StepProps) {
  const toggle = (type: string) =>
    setData((current) => ({
      ...current,
      categories: current.categories.includes(type)
        ? current.categories.filter((item) => item !== type)
        : [...current.categories, type],
    }));
  return (
    <StepIntro
      eyebrow="STEP 2 OF 10"
      title="What kind of business do you run?"
      description="Choose one or more categories. We’ll tailor the next steps to your business."
    >
      <div className="selection-grid">
        {businessTypes.map(([name, Icon], i) => {
          const selected = data.categories.includes(name);
          return (
            <motion.button
              type="button"
              key={name}
              className={selected ? "selected" : ""}
              onClick={() => toggle(name)}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.035 }}
              whileTap={{ scale: 0.98 }}
            >
              <Icon />
              <span>{name}</span>
              {selected && (
                <motion.i initial={{ scale: 0 }} animate={{ scale: 1 }}>
                  <Check />
                </motion.i>
              )}
            </motion.button>
          );
        })}
      </div>
      <h3 className="subquestion">How do you serve customers?</h3>
      <div className="segmented">
        {["Physical location", "Mobile services", "Both"].map((item) => (
          <button
            type="button"
            key={item}
            className={data.operation === item ? "active" : ""}
            onClick={() => setData((current) => ({ ...current, operation: item }))}
          >
            {item}
          </button>
        ))}
      </div>
    </StepIntro>
  );
}

function BusinessProfileStep({ data, update, logo }: StepProps & { update: Update; logo:ReactNode }) {
  return (
    <StepIntro
      eyebrow="STEP 3 OF 10"
      title="Introduce your business."
      description="Tell customers what makes your work special. Contact details entered here will appear on your public website."
    >
      <div className="ob-form-grid">
        <Field
          label="Business name"
          name="businessName"
          value={data.businessName}
          onChange={update}
          icon={<Building2 />}
        />
        <Field
          label="Business email"
          name="businessEmail"
          value={data.businessEmail}
          onChange={update}
          type="email"
          icon={<Mail />}
        />
        <Field
          label="Business phone"
          name="businessPhone"
          value={data.businessPhone}
          onChange={update}
          icon={<Phone />}
        />
        <Field
          label="WhatsApp business number"
          name="whatsapp"
          value={data.whatsapp}
          onChange={update}
          icon={<Phone />}
        />
        <Field
          label="Website URL"
          name="website"
          value={data.website}
          onChange={update}
          optional
          icon={<Globe2 />}
        />
        <Field
          label="Instagram username"
          name="instagram"
          value={data.instagram}
          onChange={update}
          optional
          icon={<Camera />}
        />
      </div>
      <label className="ob-field">
        <span>Business description</span>
        <textarea
          value={data.description}
          onChange={(event) => update("description", event.target.value)}
          placeholder="A warm, welcoming studio specializing in..."
          rows={4}
        />
      </label>
      {logo}
    </StepIntro>
  );
}

const counties = [
  "Baringo",
  "Bomet",
  "Bungoma",
  "Busia",
  "Elgeyo-Marakwet",
  "Embu",
  "Garissa",
  "Homa Bay",
  "Isiolo",
  "Kajiado",
  "Kakamega",
  "Kericho",
  "Kiambu",
  "Kilifi",
  "Kirinyaga",
  "Kisii",
  "Kisumu",
  "Kitui",
  "Kwale",
  "Laikipia",
  "Lamu",
  "Machakos",
  "Makueni",
  "Mandera",
  "Marsabit",
  "Meru",
  "Migori",
  "Mombasa",
  "Murang'a",
  "Nairobi",
  "Nakuru",
  "Nandi",
  "Narok",
  "Nyamira",
  "Nyandarua",
  "Nyeri",
  "Samburu",
  "Siaya",
  "Taita Taveta",
  "Tana River",
  "Tharaka-Nithi",
  "Trans Nzoia",
  "Turkana",
  "Uasin Gishu",
  "Vihiga",
  "Wajir",
  "West Pokot",
];

function LocationStep({ data, setData, update }: StepProps & { update: Update }) {
  return (
    <StepIntro
      eyebrow="STEP 4 OF 10"
      title="Where is your business located?"
      description="Add a simple service area so customers know where to find you."
    >
      <div className="location-details">
        <KenyaMap county={data.county} select={county=>update("county",county)}/>
        <label className="ob-field"><span>Town</span><div><input name="town" list="towns" value={data.town} onChange={e=>update("town",e.target.value)}/></div></label>
        <datalist id="towns">{[...new Set([...counties,"Eldoret","Thika","Malindi","Kakuma","Kitale","Naivasha","Ruiru","Kikuyu","Lodwar","Kerugoya","Kilgoris","Nyahururu","Voi","Kapsabet","Kabarnet","Iten","Wote","Ol Kalou","Maralal","Kapenguria","Chuka","Sotik","Mtwapa","Ukunda","Nanyuki","Hola","Mbale"])].map(t=><option key={t}>{t}</option>)}</datalist>
        {!data.privateAddress && <Field label="Physical address" name="road" value={data.road} onChange={update} placeholder="Building, floor and street"/>}
        <div className="ob-form-grid">
          <label className="ob-field"><span>Country</span><div>Kenya</div></label>
          <label className="ob-field">
            <span>County</span>
            <div>
              <select value={data.county} onChange={(event) => update("county", event.target.value)}>
                <option value="">Choose county</option>
                {counties.map((county) => (
                  <option key={county}>{county}</option>
                ))}
              </select>
            </div>
          </label>
          <Field
            label="Area or neighbourhood"
            name="area"
            value={data.area}
            onChange={update}
            placeholder="e.g. Westlands"
          />
        </div>
        <label className="check-row">
          <input
            type="checkbox"
            checked={data.privateAddress}
            onChange={(event) =>
              setData((current) => ({ ...current, privateAddress: event.target.checked }))
            }
          />
          <span>This is a mobile business. Show my service area instead of an exact address.</span>
        </label>
      </div>
    </StepIntro>
  );
}

const suggestedServices = [
  "Haircut",
  "Braiding",
  "Hair treatment",
  "Hair colouring",
  "Wash and blow-dry",
  "Loc maintenance",
];
function ServicesStep({ data, setData }: StepProps) {
  const add = (name: string) => {
    if (name!=="Custom service" && data.services.some((service) => service.name === name)) return;
    setData((current) => ({
      ...current,
      services: [
        ...current.services,
        { key:crypto.randomUUID(), id: Date.now(), name, price: 1500, duration: 60, description: "" },
      ],
    }));
  };
  const updateService = (id: number, key: keyof Service, value: string | number) =>
    setData((current) => ({
      ...current,
      services: current.services.map((service) =>
        service.id === id ? { ...service, [key]: value } : service,
      ),
    }));
  return (
    <StepIntro
      eyebrow="STEP 5 OF 10"
      title="What services do you offer?"
      description="Start with a suggestion or create your own. Prices are entered in Kenyan shillings."
    >
      <div className="suggestion-row">
        {suggestedServices.map((service) => (
          <button
            type="button"
            key={service}
            onClick={() => add(service)}
            className={data.services.some((item) => item.name === service) ? "added" : ""}
          >
            {data.services.some((item) => item.name === service) ? <Check /> : <Plus />}
            {service}
          </button>
        ))}
      </div>
      <div className="service-list">
        <AnimatePresence>
          {data.services.map((service) => (
            <motion.div
              layout
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, x: -18 }}
              key={service.id}
              className="service-editor"
            >
              <input
                value={service.name}
                onChange={(event) => updateService(service.id, "name", event.target.value)}
                aria-label="Service name"
              />
              <label>
                <span>KSh</span>
                <input
                  type="number"
                  value={service.price}
                  onChange={(event) =>
                    updateService(service.id, "price", Number(event.target.value))
                  }
                  aria-label="Price"
                />
              </label>
              <label>
                <Clock3 />
                <input
                  type="number"
                  value={service.duration}
                  onChange={(event) =>
                    updateService(service.id, "duration", Number(event.target.value))
                  }
                  aria-label="Duration in minutes"
                />
                <span>min</span>
              </label>
              <button
                type="button"
                onClick={() =>
                  setData((current) => ({
                    ...current,
                    services: current.services.filter((item) => item.id !== service.id),
                  }))
                }
                aria-label="Remove service"
              >
                <Trash2 />
              </button>
              <input className="col-span-full" placeholder="Service description" aria-label="Service description" value={service.description} onChange={e=>updateService(service.id,"description",e.target.value)}/>
            </motion.div>
          ))}
        </AnimatePresence>
        <button type="button" className="add-row" onClick={() => add("Custom service")}>
          <Plus /> Add custom service
        </button>
      </div>
    </StepIntro>
  );
}

function TeamStep({ data, setData }: StepProps) {
  const addMember = () =>
    setData((current) => ({
      ...current,
      teamSize:current.teamSize==="Just me"?"2–5 team members":current.teamSize,
      team: [
        ...current.team,
        { key:crypto.randomUUID(), assigned:[], id: Date.now(), name: "", contact: "", role: "Stylist", specialization: "" },
      ],
    }));
  const updateMember = (id: number, key: keyof TeamMember, value: string) =>
    setData((current) => ({
      ...current,
      team: current.team.map((member) => (member.id === id ? { ...member, [key]: value } : member)),
    }));
  return (
    <StepIntro
      eyebrow="STEP 6 OF 10"
      title="Great businesses are built by great teams."
      description="Tell us the team size now. Adding individual team members is optional."
    >
      <div className="team-size-grid">
        {[
          "Just me",
          "2–5 team members",
          "6–10 team members",
          "11–20 team members",
          "More than 20",
        ].map((size) => (
          <button
            type="button"
            key={size}
            onClick={() => setData((current) => ({ ...current, teamSize: size,team:size==="Just me"?[]:current.team }))}
            className={data.teamSize === size ? "selected" : ""}
          >
            <UsersRound />
            <span>{size}</span>
            {data.teamSize === size && <Check />}
          </button>
        ))}
      </div>
      <div className="team-list">
        {data.team.map((member) => (
          <motion.div layout className="member-card" key={member.id}>
            <div className="member-avatar">
              <UserRound />
            </div>
            <input
              placeholder="Team member name"
              value={member.name}
              onChange={(event) => updateMember(member.id, "name", event.target.value)}
            />
            <input
              placeholder="Invitation email" type="email"
              value={member.contact}
              onChange={(event) => updateMember(member.id, "contact", event.target.value)}
            />
            <select aria-label="Role" value={member.role} onChange={e=>updateMember(member.id,"role",e.target.value)}>
              <option>Stylist</option><option>Barber</option>
            </select>
            <input
              placeholder="Specialization"
              value={member.specialization}
              onChange={(event) => updateMember(member.id, "specialization", event.target.value)}
            />
            <button
              type="button"
              onClick={() =>
                setData((current) => ({
                  ...current,
                  team: current.team.filter((item) => item.id !== member.id),
                }))
              }
            >
              <Trash2 />
            </button>
            {!!data.services.length && <fieldset className="col-span-full"><legend>Services · leave empty for all</legend>
              {data.services.map(s=><label className="check-row" key={s.id}><input type="checkbox" checked={member.assigned.includes(s.id)} onChange={()=>setData(prev=>({...prev,team:prev.team.map(m=>m.id!==member.id?m:{...m,assigned:m.assigned.includes(s.id)?m.assigned.filter(id=>id!==s.id):[...m.assigned,s.id]})}))}/>{s.name}</label>)}
            </fieldset>}
          </motion.div>
        ))}
        <button type="button" className="add-row" onClick={addMember}>
          <Plus /> Add team member
        </button>
      </div>
      <div className="prototype-note">
        <ShieldCheck /> Completing setup sends invitations to the email addresses above.
      </div>
    </StepIntro>
  );
}

function HoursStep({ data, setData }: StepProps) {
  const updateDay = (day: string, patch: Partial<DayHours>) =>
    setData((current) => ({
      ...current,
      hours: { ...current.hours, [day]: { ...current.hours[day], ...patch } },
    }));
  const copyMonday = () =>
    setData((current) => ({
      ...current,
      hours: Object.fromEntries(days.map((day) => [day, { ...current.hours.Monday }])),
    }));
  return (
    <StepIntro
      eyebrow="STEP 7 OF 10"
      title="When are you open for business?"
      description="Set your regular week. Times are in Africa/Nairobi (UTC+3)."
    >
      <div className="schedule-toolbar">
        <button type="button" onClick={copyMonday}>
          <Copy /> Copy Monday to all days
        </button>
        <span>EAT · UTC+3</span>
      </div>
      <div className="schedule-list">
        {days.map((day) => (
          <div className={`schedule-day ${!data.hours[day].open ? "closed" : ""}`} key={day}>
            <label className="switch">
              <input aria-label={day+" open"}
                type="checkbox"
                checked={data.hours[day].open}
                onChange={(event) => updateDay(day, { open: event.target.checked })}
              />
              <i />
            </label>
            <strong>{day}</strong>
            {data.hours[day].open ? (
              <>
                <input
                  type="time"
                  aria-label={day+" opens"} value={data.hours[day].start}
                  onChange={(event) => updateDay(day, { start: event.target.value })}
                />
                <span>to</span>
                <input
                  type="time"
                  aria-label={day+" closes"} value={data.hours[day].end}
                  onChange={(event) => updateDay(day, { end: event.target.value })}
                />

              </>
            ) : (
              <em>Closed</em>
            )}
          </div>
        ))}
      </div>
    </StepIntro>
  );
}

const onboardingPlans = [
  {
    name: "Starter",
    monthly: 899,
    annual: 765,
    features: ["Online bookings", "Up to 3 staff", "Customer management"],
  },
  {
    name: "Professional",
    monthly: 2499,
    annual: 2124,
    features: ["Everything in Starter", "Advanced analytics", "Website integration"],
  },
  {
    name: "Business",
    monthly: 2999,
    annual: 2549,
    features: ["Everything in Professional", "Multiple branches", "Priority support"],
  },
];
function SubscriptionStep({ data, setData }: StepProps) {
  return (
    <StepIntro
      eyebrow="STEP 9 OF 10"
      title="Choose a plan that grows with your business."
      description="Choose monthly or annual pricing. No payment is required."
    >
      <div className="ob-billing">
        <button
          type="button"
          className={!data.annual ? "active" : ""}
          onClick={() => setData((current) => ({ ...current, annual: false }))}
        >
          Monthly
        </button>
        <button
          type="button"
          className={data.annual ? "active" : ""}
          onClick={() => setData((current) => ({ ...current, annual: true }))}
        >
          Annual <span>Save 15%</span>
        </button>
      </div>
      <div className="ob-plan-grid">
        {onboardingPlans.map((plan) => (
          <motion.button
            type="button"
            whileHover={{ y: -5 }}
            key={plan.name}
            className={`${data.plan === plan.name ? "selected" : ""} ${plan.name === "Professional" ? "recommended" : ""}`}
            onClick={() => setData((current) => ({ ...current, plan: plan.name }))}
          >
            {plan.name === "Professional" && <em>MOST POPULAR</em>}
            <h3>{plan.name}</h3>
            <p>
              <small>KSh</small>
              <strong>{data.annual ? plan.annual : plan.monthly}</strong>
              <span>/ month</span>
            </p>
            <ul>
              {plan.features.map((feature) => (
                <li key={feature}>
                  <Check />
                  {feature}
                </li>
              ))}
            </ul>
            {data.plan === plan.name && (
              <i>
                <Check />
              </i>
            )}
          </motion.button>
        ))}
      </div>
      <div className="prototype-note">
        <ShieldCheck /> This saves your preference only. Billing is not active.
      </div>
    </StepIntro>
  );
}

function CompleteStep({ data, selectBusiness }: { data: OnboardingData; selectBusiness:()=>void }) {
  const [copied, setCopied] = useState(false);
  const bookingLink = new URL("/book/"+data.slug,location.origin).href;
  const qr=useRef<HTMLCanvasElement>(null);
  return (
    <div className="complete-step">
      <motion.div
        className="complete-check"
        initial={{ scale: 0, rotate: -20 }}
        animate={{ scale: 1, rotate: 0 }}
        transition={{ type: "spring", stiffness: 180, damping: 15 }}
      >
        <Check />
      </motion.div>
      <span className="prototype-pill">BUSINESS REGISTERED</span>
      <h1>Your business is ready to shine.</h1>
      <p>
        {data.businessName} is registered. Your {data.plan} plan preference is saved.
      </p>
      <div className="setup-summary">
        {[
          ["Business", data.businessName || "Your business"],
          ["Category", data.categories.join(", ") || "Not selected"],
          [
            "Location",
            [data.area, data.county, data.country].filter(Boolean).join(", ") || "Not selected",
          ],
          ["Services", String(data.services.length)],
          ["Team", data.teamSize],
          ["Plan",data.plan+" · "+(data.annual?"Annual":"Monthly")],
          ["Hours", `${Object.values(data.hours).filter((day) => day.open).length} days open`],
          ["Booking link", bookingLink],
        ].map(([label, value]) => (
          <div key={label}>
            <span>{label}</span>
            <strong>{value}</strong>
          </div>
        ))}
      </div>
      <div className="complete-actions">
        <Link to="/admin/dashboard" onClick={selectBusiness} className="primary-action">
          <BarChart3 /> Go to Dashboard
        </Link>
        <a href={bookingLink} target="_blank" rel="noopener"><Eye /> Preview Booking Website</a>
        <button
          type="button"
          onClick={() => {
            void navigator.clipboard?.writeText(bookingLink).then(()=>setCopied(true)).catch(()=>window.prompt("Copy booking link",bookingLink));
          }}
        >
          <Copy />
          {copied ? "Copied" : "Copy Booking Link"}
        </button>
        <a href={"https://wa.me/?text="+encodeURIComponent(bookingLink)} target="_blank" rel="noopener">Share via WhatsApp</a>
        <QRCodeCanvas ref={qr} value={bookingLink} size={256} marginSize={4} className="hidden"/>
        <button type="button" onClick={()=>{
          const link=document.createElement("a");link.href=qr.current!.toDataURL();link.download=data.slug+".png";link.click();
        }}>Download QR code</button>
      </div>
    </div>
  );
}

function StepIntro({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow: string;
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <div className="step-content">
      <span className="step-eyebrow">{eyebrow}</span>
      <h1>{title}</h1>
      {description && <p className="step-description">{description}</p>}
      {children}
    </div>
  );
}

function ContextPanel({ step, data }: { step: number; data: OnboardingData }) {
  const contexts = [
    {
      icon: ShieldCheck,
      label: "Secure foundation",
      title: "Your business. Your workspace.",
      body: "BookifyKE keeps each business, team, customer and appointment within its own workspace.",
    },
    {
      icon: Sparkles,
      label: "Made for your craft",
      title: data.categories[0] || "Beauty businesses, beautifully organized.",
      body: "Your choices help tailor services, scheduling and booking recommendations.",
    },
    {
      icon: Building2,
      label: "Live profile preview",
      title: data.businessName || "Your business name",
      body: data.description || "Your customer-facing profile updates here as you type.",
    },
    {
      icon: MapPin,
      label: "Location preview",
      title:
        [data.area, data.county, data.country].filter(Boolean).join(", ") ||
        "Add your business area",
      body: data.privateAddress
        ? "Your exact address will stay private."
        : "Customers will see the location details you approve.",
    },
    {
      icon: Scissors,
      label: "Service menu",
      title: `${data.services.length} service${data.services.length === 1 ? "" : "s"} added`,
      body: "A clear menu helps customers choose with confidence.",
    },
    {
      icon: UsersRound,
      label: "Team workspace",
      title: data.teamSize,
      body: `${data.team.length} optional team profile${data.team.length === 1 ? "" : "s"} added.`,
    },
    {
      icon: Clock3,
      label: "Availability preview",
      title: `${Object.values(data.hours).filter((day) => day.open).length} open days`,
      body: "Appointments start at 30-minute intervals in Africa/Nairobi.",
    },
    {
      icon: Palette,
      label: "Booking website",
      title: data.businessName || "Your business",
      body: "Preview your customer website before you publish. The same controls are available in Settings.",
    },
    {
      icon: BriefcaseBusiness,
      label: "Your plan",
      title: data.plan,
      body: `${data.annual ? "Annual" : "Monthly"} billing selected. No payment is taken here.`,
    },
    {
      icon: CheckCircle2,
      label: "Ready for review",
      title: "A polished digital storefront",
      body: "Share your booking link or visit your dashboard to manage your studio.",
    },
  ];
  const context = contexts[step];
  const Icon = context.icon;
  return (
    <motion.aside
      key={step}
      className="context-panel"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
    >
      <div className="context-grid" />
      <div className="context-copy">
        <span>
          <Icon />
          {context.label}
        </span>
        <h2>{context.title}</h2>
        <p>{context.body}</p>
      </div>
      {step === 2 && (
        <div className="profile-mock" style={{ "--brand": data.brandColor } as React.CSSProperties}>
          <div className="mock-cover">
            {data.cover ? <img src={data.cover} alt="" /> : <ImagePlus />}
          </div>
          <div className="mock-logo">
            {data.logo ? <img src={data.logo} alt="" /> : data.businessName[0] || "B"}
          </div>
          <h3>{data.businessName || "Your business name"}</h3>
          <p>{data.description || "Your description will appear here."}</p>
          <span>Book now</span>
        </div>
      )}
      {step === 4 && (
        <div className="service-mock">
          {data.services.length ? (
            data.services.slice(0, 4).map((service) => (
              <div key={service.id}>
                <span>
                  <b>{service.name}</b>
                  <small>{service.duration} min</small>
                </span>
                <strong>KSh {service.price.toLocaleString()}</strong>
              </div>
            ))
          ) : (
            <div className="empty-state">
              <Scissors />
              <span>Your services will appear here</span>
            </div>
          )}
        </div>
      )}
      {step === 6 && (
        <div className="calendar-mock">
          {days.slice(0, 5).map((day) => (
            <div key={day}>
              <b>{day.slice(0, 3)}</b>
              <span className={data.hours[day].open ? "open" : ""}>
                {data.hours[day].open
                  ? `${data.hours[day].start}–${data.hours[day].end}`
                  : "Closed"}
              </span>
            </div>
          ))}
        </div>
      )}
      <div className="context-tip">
        <WandSparkles />
        <span>
          <b>Helpful tip</b> You can save this draft and continue later on this device.
        </span>
      </div>
    </motion.aside>
  );
}

type StepProps = { data: OnboardingData; setData: Dispatch<SetStateAction<OnboardingData>> };
type Update = (name: keyof OnboardingData, value: string | boolean) => void;

type Owner={id:string;email:string};
const phone=(value:string)=>value.replace(/\D/g,"").replace(/^0/,"254").replace(/^254$/,"");
const kind=(category:string)=>category==="Barbershop"?"barbershop":category==="Hair salon"?"salon":
  category==="Spa & wellness centre"?"spa":category==="Other"?"other":"beauty_spa";

export default function OnboardingPage(){
  const [owner,setOwner]=useState<Owner|null>();
  useEffect(()=>{
    const {data}=supabase.auth.onAuthStateChange((_,session)=>{
      const user=session?.user;
      setOwner(user?.email_confirmed_at && user.email?{id:user.id,email:user.email}:null);
    });
    return ()=>data.subscription.unsubscribe();
  },[]);
  if(owner===undefined)return <div className="mx-auto max-w-3xl p-10"><Skeleton kind="form" label="Loading your setup…"/></div>;
  return <Wizard key={owner?.id || "signup"} owner={owner}/>;
}

function Wizard({owner}:{owner:Owner|null}){
  const reduce=useReducedMotion();
  const draftKey="bookify:setup:"+(owner?.id || "anonymous");
  const [initial]=useState(()=>{
    if(owner){
      try{
        const draft=JSON.parse(localStorage.getItem(draftKey) || "null");
        if(draft?.key && draft.step>=1 && draft.step<=9)return draft as {key:string;step:number;data:OnboardingData;tenant?:string;files?:boolean};
      }catch{ /* A corrupt draft must not prevent registration. */ }
    }
    return {key:crypto.randomUUID(),step:owner?1:0,data:initialData,tenant:"",files:false};
  });
  const [step,setStep]=useState(initial.files && initial.step===8?7:initial.step);
  const [data,setData]=useState<OnboardingData>({...initialData,...initial.data,password:"",confirmPassword:""});
  const [errors,setErrors]=useState<Record<string,string>>({});
  const [saved,setSaved]=useState(false);
  const [busy,setBusy]=useState(false);
  const inFlight=useRef(false);
  const [existing,setExisting]=useState(false);
  const [pending,setPending]=useState(false);
  const [seconds,setSeconds]=useState(0);
  const [notice,say]=useState(initial.files?"Re-select local files before publishing.":"");
  const [preview,showPreview]=useState(false);
  const tenant=useRef(initial.tenant);
  const media=useWebsiteMedia();
  const customize=(patch:Record<string,string>)=>setData(prev=>({...prev,customization:{...prev.customization,...patch}}));
  const publicSite={
    ...data.customization,county:data.county,town:data.town,address:[!data.privateAddress && data.road,data.area].filter(Boolean).join(", "),
    email:data.businessEmail.trim(),phone:phone(data.businessPhone),whatsapp:phone(data.whatsapp),website:data.website.trim(),
    instagram:data.instagram?"https://www.instagram.com/"+data.instagram.trim().replace(/^@/,""):""
  };
  const emailRedirectTo=location.origin+"/get-started";
  const video=data.cover==="video";
  const hasFiles=media.gallery.length>0 || ["logo","photo","video"].some(k=>!!media.source(k));
  const logo=media.field("logo","Business logo","",()=>{});
  const update:Update=(name,value)=>{
    setData(prev=>({...prev,[name]:value}));
    setErrors(prev=>({...prev,[name]:""}));
  };
  useEffect(()=>{
    if(!seconds)return;
    const id=setTimeout(()=>setSeconds(seconds-1),1000);
    return ()=>clearTimeout(id);
  },[seconds]);
  const persist=useCallback((current:OnboardingData,stage:number)=>{
    if(!owner)return;
    const {password:_password,confirmPassword:_confirmation,...safe}=current;
    localStorage.setItem(draftKey,JSON.stringify({step:stage,data:safe,key:initial.key,tenant:tenant.current,files:stage<9 && hasFiles}));
  },[owner,draftKey,initial.key,hasFiles]);
  useEffect(()=>{
    try{persist(data,step)}catch{queueMicrotask(()=>say("Enable browser storage to save your progress."))}
  },[data,step,persist]);
  const save=()=>{
    try{persist(data,step);setSaved(true);setTimeout(()=>setSaved(false),1800)}
    catch{say("Could not save. Check your browser storage.")}
  };
  async function request(work:()=>Promise<void>){
    if(inFlight.current)return;
    inFlight.current=true;
    setBusy(true);say("");
    try{await work()}catch(e){say(e instanceof TypeError && e.message==="Failed to fetch"?"Connection lost. Reconnect and try again to resume setup.":e instanceof Error?e.message:"Unable to save. Please try again.")}
    finally{inFlight.current=false;setBusy(false)}
  }
  async function account(){
    const email=data.email.trim();
    const credentials={email,password:data.password};
    const result=existing?await supabase.auth.signInWithPassword(credentials):
      await supabase.auth.signUp({...credentials,options:{emailRedirectTo,data:{full_name:data.fullName.trim(),phone:phone(data.phone)}}});
    if(result.error && result.error.code!=="email_not_confirmed")throw result.error;
    if(!result.data.session?.user.email_confirmed_at){
      setPending(true);setSeconds(existing?0:60);
      setData(prev=>({...prev,password:"",confirmPassword:""}));
    }
  }
  const resend=()=>request(async()=>{
    setSeconds(60);
    const {error}=await supabase.auth.resend({type:"signup",email:data.email.trim(),options:{emailRedirectTo}});
    if(error)throw error;
    say("Confirmation requested. Check your inbox.");
  });
  function move(stage:number){
    setStep(stage);setErrors({});say("");
    window.scrollTo({top:0,behavior:reduce?"auto":"smooth"});
  }
  async function finish(){
    if(!owner)return;
    const {data:{session}}=await supabase.auth.getSession();
    if(session?.user.id!==owner.id)throw Error("Please sign in again to continue.");
    persist(data,step);
    const name=data.businessName.trim();
    const {business_id:id}=await api<{business_id:string}>("/businesses/register",{
      method:"POST",body:JSON.stringify({businessName:name,setupKey:initial.key})
    });
    if(tenant.current && tenant.current!==id)throw Error("The workspace changed. Please sign in again.");
    tenant.current=id;
    sessionStorage.setItem("businessId",id);
    persist(data,step);
    const send=<T,>(path:string,body:unknown,method="PATCH")=>{
      if(sessionStorage.getItem("businessId")!==id)throw Error("The active business changed. Reopen setup.");
      return api<T>(path,{method,body:JSON.stringify(body)});
    };
    const address=[!data.privateAddress && data.road,data.area,data.town].filter(Boolean).join(", ");
    const contact={email:data.businessEmail.trim(),phone:phone(data.businessPhone)};
    await send("/businesses/"+id,{business_name:name,business_type:kind(data.categories[0]),county:data.county,address,
      ...(contact.email?{email:contact.email}:{}),...(contact.phone?{phone:contact.phone}:{})});
    await send("/admin/settings",{salonName:name,location:address,...contact});
    const site:Record<string,string>={...publicSite,type:video?"video":"photo",description:data.description};
    const ids=new Map<number,string>();
    for(const s of data.services){
      const {service}=await send<{service:{service_id:string}}>("/admin/services",{
        serviceName:s.name.trim(),durationMinutes:s.duration,price:s.price,setupKey:s.key
      },"POST");
      ids.set(s.id,service.service_id);
      site["service-"+service.service_id]=s.description;
    }
    for(const m of data.team){
      const {staffId}=await send<{staffId:string}>("/admin/staff",{
        fullName:m.name,email:m.contact,staffType:m.role.toLowerCase(),specialty:m.specialization,setupKey:m.key
      },"POST");
      const serviceIds=m.assigned.map(key=>ids.get(key)).filter(Boolean);
      await send("/admin/staff/"+staffId+"/services",{serviceIds},"PUT");
    }
    await send("/admin/onboarding",{setupKey:initial.key,hours:data.hours,plan:data.plan,annual:data.annual,
      categories:data.categories,operation:data.operation,solo:data.teamSize==="Just me"},"PUT");
    if(sessionStorage.getItem("businessId")!==id)throw Error("The workspace changed.");
    const result=await media.publish(name,"",site);
    const completed={...data,slug:result.slug};
    persist(completed,9);
    setData(completed);move(9);
  }
  const validate = () => {
    const next: Record<string, string> = {};
    if (step === 0 && !existing) {
      if (!data.fullName.trim()) next.fullName = "Enter your full name.";
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email))
        next.email = "Enter a valid email address.";
      if (!/^254[17]\d{8}$/.test(phone(data.phone))) next.phone = "Enter a Kenyan phone number.";
      if (data.password.length < 8) next.password = "Use at least 8 characters.";
      if (data.password !== data.confirmPassword) next.confirmPassword = "Passwords do not match.";
      if (!data.terms) next.terms = "Accept the terms to continue.";
    }
    if (step === 1 && !data.categories.length)
      next.categories = "Select at least one business type.";
    if (step === 2 && !data.businessName.trim()) next.businessName = "Add a business name.";
    if (step === 3 && !data.county) next.county = "Select a county.";
    const invalid=(message:string)=>{next.form=message};
    if(!step && existing && (!data.email || !data.password))invalid("Enter your email and password.");
    if(step===2){
      if(data.businessName.trim().length>120 || data.description.length>2000)invalid("Use up to 120 characters for the name and 2,000 for the description.");
      if(data.businessEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.businessEmail.trim()))invalid("Enter a valid business email.");
      if([data.businessPhone,data.whatsapp].some(v=>phone(v) && !/^\d{7,15}$/.test(phone(v))))invalid("Check the business phone and WhatsApp numbers.");
      if(data.website && !/^https:\/\/\S+$/.test(data.website))invalid("Website URLs must start with https://");
      if(data.instagram && !/^@?[\w.]+$/.test(data.instagram))invalid("Enter the Instagram username only.");
    }
    if(step===3 && (!data.town.trim() || (!data.privateAddress && !data.road.trim()) ||
      [data.road,data.area,data.town].join(", ").length>250))invalid("Enter a town and public address within 250 characters. Mobile businesses need only a town.");
    if(step===4 && data.services.some(s=>!s.name.trim() || !Number.isInteger(s.duration) || s.duration<5 || s.price<0 || s.description.length>2000))invalid("Add a name, non-negative price, at least 5 minutes and a description under 2,000 characters.");
    if(step===5 && (data.team.some(m=>!m.name.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(m.contact)) ||
      new Set(data.team.map(m=>m.contact.toLowerCase())).size!==data.team.length))invalid("Each team member needs a name and a unique invitation email.");
    const active=Object.values(data.hours).filter(d=>d.open);
    if(step===6 && (!active.length || active.some(d=>!d.start || !d.end || d.start>=d.end)))invalid("Open at least one day and choose closing times after opening.");
    if(step===7){
      const {size,maps,secondary}=data.customization;
      if(size!==undefined && !/^(1[89]|[2-5][0-9]|6[0-4])$/.test(size))invalid("Choose a business name size between 18 and 64.");
      if(secondary && !/^\+?[\d ()-]{7,25}$/.test(secondary))invalid("Check the secondary telephone number.");
      if(maps && !/^https:\/\/(?:(?:www\.)?google\.(?:com|co\.ke)\/maps|maps\.google\.(?:com|co\.ke)\/|maps\.app\.goo\.gl\/|goo\.gl\/maps\/)/.test(maps))
        invalid("Enter a Google Maps location link.");
      for(const [key,domain] of Object.entries({youtube:"youtube.com",facebook:"facebook.com",tiktok:"tiktok.com",x:"x.com",snapchat:"snapchat.com"})){
        const link=data.customization[key];
        if(!link)continue;
        try{
          const url=new URL(link);
          if(url.protocol!=="https:" || url.pathname.length<2 || !(url.hostname===domain || url.hostname.endsWith("."+domain)))invalid("Check your "+key+" profile URL.");
        }catch{invalid("Check your "+key+" profile URL.")}
      }
    }
    if(step===7 && media.validateGallery())invalid(media.validateGallery());
    setErrors(next);
    return Object.keys(next).length === 0;
  };
  const next=()=>{
    if(!validate() || busy)return;
    if(step===0)return request(account);
    if(step===8)return request(finish);
    move(step+1);
  };
  const currentStep = (() => {
    const props = { data, setData };
    switch (step) {
      case 0:
        return <>
          {pending?<div className="grid gap-5">
            <h1>Verify your email</h1><p>Open the link sent to <strong>{data.email}</strong>, then continue with your verified account.</p>
            <button type="button" disabled={busy || seconds>0} onClick={resend}>{seconds?"Resend in "+seconds+"s":"Resend confirmation email"}</button>
            <button type="button" onClick={()=>setPending(false)}>Edit email address</button>
          </div>:existing?<StepIntro eyebrow="STEP 1 OF 10" title="Sign in to continue." description="Use your verified BookifyKE account.">
            <Field name="email" label="Email" type="email" value={data.email} onChange={update}/>
            <PasswordField name="password" label="Password" value={data.password} onChange={update}/>
            <Link to="/forgot-password?from=business">Forgot password?</Link>
          </StepIntro>:<AccountStep data={data} update={update} errors={errors} />}
          <button className="signin-copy underline" type="button" onClick={()=>{setExisting(pending || !existing);setPending(false);say("");setErrors({})}}>
            {existing && !pending?"Create a new account":"Use an existing account"}
          </button>
          <Link className="block mt-4" to="/business/login">Business login</Link>
        </>;
      case 1:
        return (
          <>
            <BusinessTypeStep {...props} />
            {errors.categories && <p className="inline-error">{errors.categories}</p>}
          </>
        );
      case 2:
        return (
          <>
            <BusinessProfileStep logo={logo} {...props} update={update} />
            {errors.businessName && <p className="inline-error">{errors.businessName}</p>}
          </>
        );
      case 3:
        return (
          <>
            <LocationStep {...props} update={update} />
            {errors.county && <p className="inline-error">{errors.county}</p>}
          </>
        );
      case 4:
        return <ServicesStep {...props} />;
      case 5:
        return <TeamStep {...props} />;
      case 6:
        return <HoursStep {...props} />;
      case 7:
        return <StepIntro eyebrow="STEP 8 OF 10" title="Your booking website" description="Choose a photograph or a looping video. Files are published when you complete setup.">
          {logo}
          <HeroEditor media={media} type={video?"video":"photo"} change={v=>update("cover",v)} remove={()=>{}}/>
          <details className="web-section col-span-full"><summary>Website Branding</summary>
            <Branding site={publicSite} change={customize} name={data.businessName} logo={media.source("logo")} gallery={media.gallery.some(p=>p.published)}/>
          </details>
          <details className="web-section col-span-full"><summary>Contact &amp; Social Links</summary>
            <ContactEditor onboarding site={publicSite} change={customize}/>
          </details>
          <GalleryEditor media={media} name={data.businessName}/>
          <p>Select files again after a refresh.</p>
          <button className="add-row" type="button" onClick={()=>showPreview(true)}><Eye/> Preview Booking Website</button>
        </StepIntro>;
      case 8:
        return <SubscriptionStep {...props} />;
      default:
        return <>
          <CompleteStep data={data} selectBusiness={()=>{
            if(tenant.current)sessionStorage.setItem("businessId",tenant.current);
          }} />
          <button className="mt-6 underline" type="button" onClick={()=>{
            localStorage.removeItem(draftKey);
            location.reload();
          }}>Register another business</button>
        </>;
    }
  })();
  return <>
    {preview && <dialog ref={node=>{if(node && !node.open)node.showModal()}} onCancel={()=>showPreview(false)} className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none bg-[#F2EFE9] text-[#303030]">
      <StudioFront business={{business_name:data.businessName,business_type:kind(data.categories[0]),logo_url:media.source("logo")}}
        preview hours={{weekly_hours:data.hours}} site={{...publicSite,description:data.description,type:video?"video":"photo",photo:media.source("photo"),video:media.source("video")}}
        services={data.services.map(s=>({service_id:s.key,service_name:s.name,duration_minutes:s.duration,price:s.price}))}
        gallery={media.gallery.filter(item=>item.published)} details={()=>showPreview(false)} book={()=>showPreview(false)}/>
      <button className="fixed bottom-5 left-1/2 -translate-x-1/2 bg-white px-5 py-3" onClick={()=>showPreview(false)}>Close preview</button>
    </dialog>}
    <div className="bookify-onboarding">
      <header className="ob-header">
        <Link to="/" className="ob-brand">
          <span>
            <CalendarDays />
          </span>
          Bookify<b>KE</b>
        </Link>
        <div className="ob-progress-label">
          <span>Step {step + 1} of 10</span>
          <strong>{steps[step]}</strong>
        </div>
        {owner && step < 9 && <button type="button" aria-label="Save progress" disabled={media.preparing || busy} className="save-progress" onClick={save}>
          {saved ? <CheckCircle2 /> : <Save />}
          {saved ? "Saved" : "Save & continue later"}
        </button>}
      </header>
      <div className="progress-track">
        <motion.i
          animate={{ width: `${((step + 1) / 10) * 100}%` }}
          transition={{ duration: 0.45, ease }}
        />
      </div>
      <main className="onboarding-layout">
        <section className="onboarding-form">
          <div className="step-dots">
            {steps.map((label, index) => (
              <button
                type="button"
                key={label}
                disabled={media.preparing || busy || index>=step || index===0 || step===9} aria-current={index===step?"step":undefined} onClick={()=>move(index)}
                className={`${index === step ? "active" : ""} ${index < step ? "done" : ""}`}
                aria-label={`Step ${index + 1}: ${label}`}
              >
                <span>{index < step ? <Check /> : index + 1}</span><small>{label}</small>
              </button>
            ))}
          </div>
          <AnimatePresence mode="wait">
            <motion.div
              key={step}
              initial={reduce ? false : { opacity: 0, x: 30 }}
              animate={{ opacity: 1, x: 0 }}
              exit={reduce ? undefined : { opacity: 0, x: -20 }}
              transition={{ duration: 0.34, ease }}
              className="step-stage"
            >
              <fieldset className="min-w-0" disabled={media.preparing || busy}>
                {owner && step===1 && <p className="mb-5">Signed in as {owner.email} · <button className="underline" onClick={()=>void supabase.auth.signOut({scope:"local"})}>Switch account</button></p>}
                {currentStep}
              </fieldset>
            </motion.div>
          </AnimatePresence>
          {media.progress && <p role="status">{media.progress}</p>}
          {(notice || errors.form || media.error) && <p role="alert" className="inline-error">{notice || errors.form || media.error}</p>}
          {step < 9 && !pending && (
            <div className="step-actions">
              <button type="button" className="back-action" onClick={()=>move(step-1)} disabled={media.preparing || busy || step <= 1}>
                <ArrowLeft /> Back
              </button>
              <div>
                {[4, 5, 7].includes(step) && (
                  <button type="button" className="skip-action" disabled={media.preparing || busy} onClick={()=>{
                    if(step===4)setData(d=>({...d,services:[],team:d.team.map(m=>({...m,assigned:[]}))}));
                    if(step===5)setData(d=>({...d,team:[],teamSize:"Later"}));
                    if(step===7){setData(prev=>({...prev,customization:{}}));media.clearGallery();media.remove("photo");media.remove("video");update("cover","photo")}
                    move(step+1);
                  }}>
                    Skip for now
                  </button>
                )}
                <button type="button" className="continue-action" disabled={media.preparing || busy} onClick={next}>
                  {busy ? <><LoaderCircle className="animate-spin"/> Saving…</> : step===8 ? "Complete setup" : step===0 ? existing?"Sign in":"Create admin account" : "Continue"}
                  <ArrowRight />
                </button>
              </div>
            </div>
          )}
        </section>
        <ContextPanel step={step} data={{...data,logo:media.source("logo"),cover:media.source("photo")}} />
      </main>
    </div></>;
}
