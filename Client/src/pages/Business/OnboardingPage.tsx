import "./onboarding.css";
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
  Link2,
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
  Upload,
  UserRound,
  UsersRound,
  WandSparkles,
  X,
} from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {

  type Dispatch,
  type ReactNode,
  type SetStateAction,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Link } from "react-router-dom";


const ease = [0.22, 1, 0.36, 1] as const;

type Service = { id: number; name: string; price: number; duration: number; description: string };
type TeamMember = {
  id: number;
  name: string;
  contact: string;
  role: string;
  specialization: string;
};
type DayHours = { open: boolean; start: string; end: string };
type OnboardingData = {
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

function UploadField({
  label,
  value,
  onChange,
  optional,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  optional?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const load = (file?: File) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => onChange(String(reader.result));
    reader.readAsDataURL(file);
  };
  return (
    <div
      className="upload-field"
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => {
        event.preventDefault();
        load(event.dataTransfer.files[0]);
      }}
    >
      <input
        ref={input}
        type="file"
        accept="image/*"
        hidden
        onChange={(event) => load(event.target.files?.[0])}
      />
      {value ? (
        <div className="upload-preview">
          <img src={value} alt="" />
          <button type="button" onClick={() => onChange("")} aria-label={`Remove ${label}`}>
            <X />
          </button>
        </div>
      ) : (
        <button type="button" onClick={() => input.current?.click()}>
          <Upload />
          <span>
            <b>{label}</b>
            <small>Drop an image here or browse {optional && "· Optional"}</small>
          </span>
        </button>
      )}
    </div>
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
      <button
        type="button"
        className="google-button"
        disabled
        title="Connect to existing auth to enable"
      >
        <Globe2 /> Continue with Google <small>Connect auth to enable</small>
      </button>
      <div className="or-divider">
        <span />
        or use your email
        <span />
      </div>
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
      <p className="signin-copy">
        Already have an account? <Link to="/business/login">Sign in</Link>
      </p>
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

function BusinessProfileStep({ data, setData, update }: StepProps & { update: Update }) {
  return (
    <StepIntro
      eyebrow="STEP 3 OF 10"
      title="Introduce your business."
      description="Tell customers what makes your work special. You can refine this later."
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
      <div className="upload-grid">
        <UploadField
          label="Business logo"
          value={data.logo}
          onChange={(logo) => setData((current) => ({ ...current, logo }))}
        />
        <UploadField
          label="Cover image"
          optional
          value={data.cover}
          onChange={(cover) => setData((current) => ({ ...current, cover }))}
        />
      </div>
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
        <div className="ob-form-grid">
          <Field
            label="Country"
            name="country"
            value={data.country}
            onChange={update}
            placeholder="e.g. Kenya"
          />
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
    if (data.services.some((service) => service.name === name)) return;
    setData((current) => ({
      ...current,
      services: [
        ...current.services,
        { id: Date.now(), name, price: 1500, duration: 60, description: "" },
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
      team: [
        ...current.team,
        { id: Date.now(), name: "", contact: "", role: "Stylist", specialization: "" },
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
            onClick={() => setData((current) => ({ ...current, teamSize: size }))}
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
              placeholder="Email or phone"
              value={member.contact}
              onChange={(event) => updateMember(member.id, "contact", event.target.value)}
            />
            <input
              placeholder="Role"
              value={member.role}
              onChange={(event) => updateMember(member.id, "role", event.target.value)}
            />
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
          </motion.div>
        ))}
        <button type="button" className="add-row" onClick={addMember}>
          <Plus /> Add team member
        </button>
      </div>
      <div className="prototype-note">
        <ShieldCheck /> Prototype only — no staff invitations will be sent.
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
      description="Set your regular week. Special dates can be configured later. Timezone: East Africa Time."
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
              <input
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
                  value={data.hours[day].start}
                  onChange={(event) => updateDay(day, { start: event.target.value })}
                />
                <span>to</span>
                <input
                  type="time"
                  value={data.hours[day].end}
                  onChange={(event) => updateDay(day, { end: event.target.value })}
                />
                <button type="button">+ Break</button>
              </>
            ) : (
              <em>Closed</em>
            )}
          </div>
        ))}
      </div>
      <div className="ob-form-grid compact-selects">
        <label className="ob-field">
          <span>Appointment intervals</span>
          <div>
            <CalendarDays />
            <select
              value={data.interval}
              onChange={(event) =>
                setData((current) => ({ ...current, interval: event.target.value }))
              }
            >
              <option>15 minutes</option>
              <option>30 minutes</option>
              <option>60 minutes</option>
            </select>
          </div>
        </label>
        <label className="ob-field">
          <span>Booking buffer</span>
          <div>
            <Clock3 />
            <select
              value={data.buffer}
              onChange={(event) =>
                setData((current) => ({ ...current, buffer: event.target.value }))
              }
            >
              <option>No buffer</option>
              <option>10 minutes</option>
              <option>15 minutes</option>
              <option>30 minutes</option>
            </select>
          </div>
        </label>
      </div>
    </StepIntro>
  );
}

function BrandingStep({ data, setData, update }: StepProps & { update: Update }) {
  const suggestedSlug = (data.businessName || "your-business")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
  useEffect(() => {
    if (!data.slug) setData((current) => ({ ...current, slug: suggestedSlug }));
  }, [suggestedSlug]);
  return (
    <StepIntro
      eyebrow="STEP 8 OF 10"
      title="Make BookifyKE feel like your brand."
      description="Personalize the page customers will see before they book."
    >
      <div className="branding-controls">
        <label className="color-field">
          <span>Primary brand colour</span>
          <div>
            <input
              type="color"
              value={data.brandColor}
              onChange={(event) => update("brandColor", event.target.value)}
            />
            <b>{data.brandColor}</b>
          </div>
        </label>
        <Field
          label="Personalized booking URL"
          name="slug"
          value={data.slug}
          onChange={update}
          icon={<Link2 />}
        />
        <label className="ob-field wide">
          <span>Welcome message</span>
          <textarea
            rows={3}
            value={data.welcome}
            onChange={(event) => update("welcome", event.target.value)}
          />
        </label>
      </div>
      <div className="slug-status">
        <CheckCircle2 /> app.bookifyke.com/book/{data.slug || suggestedSlug}{" "}
        <span>Available in prototype</span>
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
      description="No payment is required in this prototype. Prices remain editable proposals."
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
        <ShieldCheck /> Subscription selection is a demonstration. No payment will be collected.
      </div>
    </StepIntro>
  );
}

function CompleteStep({ data }: { data: OnboardingData }) {
  const [copied, setCopied] = useState(false);
  const bookingLink = `app.bookifyke.com/book/${data.slug || "your-business"}`;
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
      <span className="prototype-pill">PROTOTYPE SETUP COMPLETE</span>
      <h1>Your business is ready to shine.</h1>
      <p>
        This is a demonstration summary. Account creation will only be confirmed after the existing
        backend and Supabase authentication approve it.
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
        <Link to="/admin/dashboard" className="primary-action">
          <BarChart3 /> Go to Dashboard
        </Link>
        <button type="button">
          <Eye /> Preview Booking Page
        </button>
        <button
          type="button"
          onClick={() => {
            navigator.clipboard?.writeText(bookingLink);
            setCopied(true);
          }}
        >
          <Copy />
          {copied ? "Copied" : "Copy Booking Link"}
        </button>
        <button type="button">
          <Globe2 /> Set Up Website Integration
        </button>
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
      body: `${data.interval} intervals with a ${data.buffer.toLowerCase()} buffer.`,
    },
    {
      icon: Palette,
      label: "Booking page preview",
      title: data.businessName || "Your business",
      body: data.welcome,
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
      body: "Connect the existing backend to turn this prototype setup into a live business workspace.",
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
          <button type="button">Book now</button>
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
      {step === 7 && (
        <div className="booking-mock" style={{ "--brand": data.brandColor } as React.CSSProperties}>
          <span className="mock-browser">app.bookifyke.com/book/{data.slug}</span>
          <div className="mock-hero">
            {data.logo ? <img src={data.logo} alt="" /> : <Sparkles />}
            <h3>{data.businessName || "Your business"}</h3>
            <p>{data.welcome}</p>
            <button type="button">Book an appointment</button>
          </div>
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

export default function OnboardingPage() {
  const reduce = useReducedMotion();
  const [step, setStep] = useState(0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<OnboardingData>(initialData);
  useEffect(() => {
    try {
      const stored = localStorage.getItem("bookifyke-onboarding-draft");
      if (stored) {
        const draft = { ...initialData, ...JSON.parse(stored), password: "", confirmPassword: "" };
        setData(draft);
        localStorage.setItem("bookifyke-onboarding-draft", JSON.stringify(draft));
      }
    } catch {
      // Ignore invalid or inaccessible drafts.
    } finally {
      setLoading(false);
    }
  }, []);
  const update: Update = (name, value) => {
    setData((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: "" }));
  };
  const save = () => {
    localStorage.setItem("bookifyke-onboarding-draft", JSON.stringify({ ...data, password: "", confirmPassword: "" }));
    setSaved(true);
    window.setTimeout(() => setSaved(false), 1800);
  };
  const validate = () => {
    const next: Record<string, string> = {};
    if (step === 0) {
      if (!data.fullName.trim()) next.fullName = "Enter your full name.";
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email))
        next.email = "Enter a valid email address.";
      if (data.phone.replace(/\D/g, "").length < 12) next.phone = "Enter a Kenyan phone number.";
      if (data.password.length < 8) next.password = "Use at least 8 characters.";
      if (data.password !== data.confirmPassword) next.confirmPassword = "Passwords do not match.";
      if (!data.terms) next.terms = "Accept the terms to continue.";
    }
    if (step === 1 && !data.categories.length)
      next.categories = "Select at least one business type.";
    if (step === 2 && !data.businessName.trim()) next.businessName = "Add a business name.";
    if (step === 3 && !data.county) next.county = "Select a county.";
    setErrors(next);
    return Object.keys(next).length === 0;
  };
  const next = () => {
    if (!validate()) return;
    save();
    setStep((current) => Math.min(9, current + 1));
    window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
  };
  const back = () => {
    setStep((current) => Math.max(0, current - 1));
    window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
  };
  const currentStep = useMemo(() => {
    const props = { data, setData };
    switch (step) {
      case 0:
        return <AccountStep data={data} update={update} errors={errors} />;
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
            <BusinessProfileStep {...props} update={update} />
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
        return <BrandingStep {...props} update={update} />;
      case 8:
        return <SubscriptionStep {...props} />;
      default:
        return <CompleteStep data={data} />;
    }
  }, [step, data, errors]);
  if (loading)
    return (
      <div className="bookify-onboarding ob-loading">
        <LoaderCircle /> Loading your setup…
      </div>
    );
  return (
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
        <button type="button" className="save-progress" onClick={save}>
          {saved ? <CheckCircle2 /> : <Save />}
          {saved ? "Saved" : "Save & continue later"}
        </button>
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
                onClick={() => index < step && setStep(index)}
                className={`${index === step ? "active" : ""} ${index < step ? "done" : ""}`}
                aria-label={`Step ${index + 1}: ${label}`}
              >
                <span>{index < step ? <Check /> : index + 1}</span>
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
              {currentStep}
            </motion.div>
          </AnimatePresence>
          {step < 9 && (
            <div className="step-actions">
              <button type="button" className="back-action" onClick={back} disabled={step === 0}>
                <ArrowLeft /> Back
              </button>
              <div>
                {[4, 5].includes(step) && (
                  <button type="button" className="skip-action" onClick={() => setStep(step + 1)}>
                    Skip for now
                  </button>
                )}
                <button type="button" className="continue-action" onClick={next}>
                  {step === 8 ? "Complete setup" : "Continue"}
                  <ArrowRight />
                </button>
              </div>
            </div>
          )}
        </section>
        <ContextPanel step={step} data={data} />
      </main>
    </div>
  );
}
