import { salonDate } from "./Admin/dashboardData";
import { RequestError, Skeleton, WorkspaceLoading, ButtonLoading } from "../components/Loading";
import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Navigate, useNavigate, useOutletContext } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { api, kes } from "../lib/api";
import { Link2, CheckCircle2 } from "lucide-react";

type Service = {
  service_id: string;
  service_name: string;
  price: number;
  duration_minutes: number;
};

type Barber = {
  services: string[];
  staff_id: string;
  full_name: string;
  staff_type: string;
  specialty: string | null;
};

type Appointment = {
  appointment_id: string;
  appointment_date: string;
  start_time: string;
  end_time: string;
  status: string;
  total_amount: number;
  staff: {
    full_name: string;
  } | null;
  service: {
    service_name: string;
    duration_minutes: number;
  } | null;
};

type CustomerDashboard = {
  appointments: Appointment[];
  upcoming: Appointment | null;
  metrics: {
    visitsThisYear: number;
    favouriteService: {
      name: string;
      count: number;
    } | null;
  };
};



function Dashboard({businessName}:{businessName:string}) {
  const user=useOutletContext<string>();
  const slug=sessionStorage.getItem("bookingSlug") ?? "";
  const [intent]=useState(()=>{
    const query=new URLSearchParams(location.search);
    if(query.has("studio"))return query;
    const saved=new URLSearchParams(sessionStorage.getItem("bookingIntent") ?? "");
    return saved.get("user")===user && saved.get("studio")===slug?saved:new URLSearchParams();
  });
  const rememberService=useCallback((service:string)=>{
    sessionStorage.setItem("bookingIntent",new URLSearchParams({user,studio:slug,service}).toString());
  },[user,slug]);
  const [loading, setLoading] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [fullName, setFullName] = useState("");
    // Greeting that follows the time of day in Nairobi, using the customer's first name
  const nairobiHour = Number(
    new Date().toLocaleString("en-GB", { hour: "numeric", hour12: false, timeZone: "Africa/Nairobi" })
  );
  const greeting =
    nairobiHour < 12 ? "Good morning" : nairobiHour < 17 ? "Good afternoon" : "Good evening";
    const firstName = fullName.trim().split(" ")[0] || "";

  const [services, setServices] = useState<Service[]>([]);
  const [barbers, setBarbers] = useState<Barber[]>([]);
  const [dashboard, setDashboard] = useState<CustomerDashboard | null>(null);

  const [selectedService, setSelectedService] = useState<Service | null>(null);
  const [selectedBarber, setSelectedBarber] = useState<Barber | null>(null);
  const [bookingDate, setBookingDate] = useState(salonDate);
  const [availableSlots, setAvailableSlots] = useState<string[]>([]);
  const [selectedTime, setSelectedTime] = useState("");
  const [bookingStep, setBookingStep] = useState<1 | 2 | 3>(1);

  const [catalogueLoading, setCatalogueLoading] = useState(true);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [bookingLoading, setBookingLoading] = useState(false);

  const [calendarConnected, setCalendarConnected] = useState(false);
  const [calendarLoading, setCalendarLoading] = useState(true);

  const [pageError, setPageError] = useState("");
  const [bookingError, setBookingError] = useState("");
  const [bookingSuccess, setBookingSuccess] = useState("");
  const [cancellingId, setCancellingId] = useState("");
  const [cancelNotice, setCancelNotice] = useState("");

  const navigate = useNavigate();
  const eligible=barbers.filter(person=>!selectedService || !person.services.length || person.services.includes(selectedService.service_id));
  useEffect(()=>{
    if(intent.has("studio")){
      sessionStorage.removeItem("bookingIntent");
      if(intent.get("studio")===slug && intent.get("service"))rememberService(intent.get("service")!);
      navigate("/dashboard",{replace:true});
    }
  },[intent,navigate,rememberService,slug]);
  const ready=!!dashboard && !loading;
  useEffect(()=>{
    if(ready && (intent.has("service") || intent.has("staff")))
      document.getElementById("book-appointment")?.scrollIntoView();
  },[ready,intent]);

  const serifStyle = {
    fontFamily: '"DM Serif Display", serif',
    fontWeight: 400,
    fontStyle: "normal",
  };

  const formatDate = (date: string) =>
    new Intl.DateTimeFormat("en-KE", {
      weekday: "short",
      day: "numeric",
      month: "short",
      year: "numeric",
    }).format(new Date(`${date}T12:00:00`));

  const handleSignout = async () => {
    const { error } = await supabase.auth.signOut();

    if (error) {
      console.error("Sign out failed:", error.message);
      return;
    }

    navigate("/sign-in", { replace: true });
  };


const connectGoogleCalendar = async () => {
  try {
    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (!session) {
      alert("Please sign in first.");
      return;
    }

    const data = await api<{url:string}>("/google/connect",{method:"POST"});

    // Backend returns the Google authorization URL.
    window.location.assign(data.url);
  } catch (error) {
    console.error("Google Calendar connection error:", error);
    alert("Unable to connect Google Calendar.");
  }
};

const disconnectGoogleCalendar = async () => {
  try {
    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (!session) {
      return;
    }

    await api("/google/disconnect",{method:"DELETE"});
    setCalendarConnected(false);
    alert("Google Calendar disconnected successfully.");
  } catch (error) {
    console.error("Disconnect error:", error);
    alert("Unable to disconnect Google Calendar.");
  }
};

  const loadDashboard = async () => {
    try {
      const response = await api<CustomerDashboard>("/customer/dashboard");
      setDashboard(response);
    } catch (error) {
      setPageError(
        error instanceof Error
          ? error.message
          : "Unable to load your appointments."
      );
    }
  };
  
  // Cancel the customer's own upcoming appointment
  const cancelAppointment = async (appointmentId: string) => {
    if (!window.confirm("Cancel this appointment? This cannot be undone.")) return;

       setCancellingId(appointmentId);
    setPageError("");
    setCancelNotice("");

    try {
      await api(`/customer/appointments/${appointmentId}/cancel`, { method: "PATCH" });
      setCancelNotice("Your appointment has been cancelled.");
      await loadDashboard();

    } catch (error) {
      setPageError(
        error instanceof Error ? error.message : "Unable to cancel appointment."
      );
    } finally {
      setCancellingId("");
    }
  };


  useEffect(() => {
    let active = true;

    const loadUser = async () => {
      const { data, error } = await supabase.auth.getUser();

      if (!active) return;

            if (!error && data.user?.email_confirmed_at) {
        setAuthenticated(true);

        // Prefer the name saved in the users table, then the sign-up data
        const { data: profile } = await supabase
          .from("users")
          .select("full_name")
          .eq("user_id", data.user.id)
          .maybeSingle();

        setFullName(
          profile?.full_name?.trim() ||
            data.user.user_metadata?.full_name ||
            ""
        );
      }

      setLoading(false);
    };

    void loadUser().catch(() => { if (active) setLoading(false); });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const loadCatalogue = async () => {
      try {
        const [servicesResponse, barbersResponse] = await Promise.all([
          api<{ services: Service[] }>("/services"),
          api<{ staff: Barber[] }>("/public/businesses/"+slug+"/staff"),
        ]);

        setServices(servicesResponse.services);
        setBarbers(barbersResponse.staff);
        if(intent.get("studio")===slug){
          const service=servicesResponse.services.find(s=>s.service_id===intent.get("service"));
          if(service){
            setSelectedService(service);
            setBookingStep(2);
          }else if(intent.has("service")){
            sessionStorage.removeItem("bookingIntent");
            setBookingError("This service is no longer available here. Please choose another service.");
          }
        }
      } catch (error) {
        setPageError(
          error instanceof Error
            ? error.message
            : "Unable to load salon services and barbers."
        );
      } finally {
        setCatalogueLoading(false);
      }
    };

    void loadCatalogue();
  }, [slug,intent]);

  useEffect(() => {
    void loadDashboard();
  }, []);

  useEffect(() => {
    if (!selectedService || !selectedBarber || !bookingDate) {
      setAvailableSlots([]);
      setSelectedTime("");
      return;
    }

    const controller = new AbortController();
    const { signal } = controller;
    const loadAvailableSlots = async () => {
      setSlotsLoading(true);
      setBookingError("");
      setSelectedTime("");

      try {
        const response = await api<{ slots: string[] }>(
          `/customer/availability?staffId=${encodeURIComponent(
            selectedBarber.staff_id
          )}&serviceId=${encodeURIComponent(
            selectedService.service_id
          )}&date=${encodeURIComponent(bookingDate)}`, { signal }
        );

        if (!signal.aborted) setAvailableSlots(response.slots);
      } catch (error) {
        if (signal.aborted) return;
        setAvailableSlots([]);
        setBookingError(
          error instanceof Error
            ? error.message
            : "Unable to load available times."
        );
      } finally {
        if (!signal.aborted) setSlotsLoading(false);
      }
    };

    void loadAvailableSlots();
    return () => controller.abort();
  }, [selectedService, selectedBarber, bookingDate]);

  useEffect(() => {
  const checkCalendarConnection = async () => {
    if (!authenticated) {
      setCalendarLoading(false);
      return;
    }
    setCalendarLoading(true);
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session) {
        setCalendarConnected(false);
        return;
      }

      const data = await api<{connected:boolean}>("/google/status");

      setCalendarConnected(data.connected === true);
    } catch (error) {
      console.error("Calendar status error:", error);
      setCalendarConnected(false);
    } finally {
      setCalendarLoading(false);
    }
  };

  void checkCalendarConnection();
}, [authenticated]);


  const handleBooking = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!selectedService || !selectedBarber || !bookingDate || !selectedTime) {
      setBookingError(
        "Please select a service, barber, date, and available time."
      );
      return;
    }

    setBookingLoading(true);
    setBookingError("");
    setBookingSuccess("");

    try {
      await api("/customer/appointments", {
        method: "POST",
        body: JSON.stringify({
          serviceId: selectedService.service_id,
          staffId: selectedBarber.staff_id,
          appointmentDate: bookingDate,
          startTime: selectedTime,
        }),
      });

      sessionStorage.removeItem("bookingIntent");
      setBookingSuccess("Your appointment has been confirmed.");
      setSelectedTime("");
      setAvailableSlots([]);

      await loadDashboard();
    } catch (error) {
      setBookingError(
        error instanceof Error
          ? error.message
          : "Unable to create your appointment."
      );
    } finally {
      setBookingLoading(false);
    }
  };

  if (loading) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#F7F5F1]">
        <WorkspaceLoading label="Loading your appointments..." />
      </main>
    );
  }

  if (!authenticated) {
    return <Navigate to="/sign-in" replace />;
  }

  if (!dashboard) return pageError ? <RequestError message={pageError} /> : <main className="p-8"><Skeleton kind="cards" count={3} /><Skeleton label="Loading appointments..." /></main>;

  return (
    <main className="min-h-screen bg-[#F7F5F1] px-5 py-10 md:px-10 lg:px-16">
      <div className="mx-auto max-w-7xl">
        {/* Account banner */}
        <section className="relative overflow-hidden bg-[#35231E] px-6 py-8 md:px-10 md:py-10">
          <div className="pointer-events-none absolute -right-24 -top-40 h-[420px] w-[420px] rounded-full border border-[#795044]/50" />
          <div className="pointer-events-none absolute -right-10 -top-28 h-[330px] w-[330px] rounded-full border border-[#795044]/40" />

          <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <div className="flex items-center gap-4">
                <div className="grid h-10 w-10 place-items-center rounded-full bg-[#F2E9DB] text-sm font-bold text-[#35231E]">
                  {fullName.charAt(0).toUpperCase()}
                </div>

                <p className="text-sm font-semibold uppercase tracking-[0.25em] text-[#E6D6B8]">
                  My account
                </p>


            
              </div>

              <h1
                style={serifStyle}
                className="mt-6 max-w-3xl text-4xl leading-tight text-[#FFFDF8] sm:text-5xl lg:text-4xl"
              >
               {greeting}{firstName ? `, ${firstName}` : ""}.
              </h1>

              <p className="mt-4 text-base text-[#E6D6B8]">
                Your appointments and visit history, all in one place.
              </p>
            </div>

            <div className="flex shrink-0 gap-3 lg:pb-1">
              <a
                href="#book-appointment"
                className="bg-[#FFFDF8] px-5 py-3 text-sm font-medium text-[#35231E] transition hover:bg-[#EFE5D7]"
              >
                Book a chair
              </a>

              <button
                type="button"
                onClick={handleSignout}
                className="border border-[#806157] px-5 py-3 text-sm font-semibold text-[#FFFDF8] transition hover:border-[#FFFDF8] hover:bg-[#4A2E27]"
              >
                Sign out
              </button>
            </div>
          </div>
        </section>

        {pageError && (
          <p className="mt-5 border border-red-200 bg-red-50 p-4 text-red-700">
            {pageError} <button type="button" className="underline" onClick={() => window.location.reload()}>Try again</button>
          </p>
        )}

        {/* Summary cards */}
        <section className="mt-5 grid gap-5 md:grid-cols-3">
          <article className="border-t-4 border-[#B89B77] bg-white p-8">
            <p className="text-sm text-[#82766E]">Next appointment</p>

            <h2 style={serifStyle} className="mt-6 text-3xl text-[#35231E]">
              {dashboard?.upcoming
                ? `${formatDate(dashboard.upcoming.appointment_date)} · ${dashboard.upcoming.start_time.slice(0, 5)}`
                : "No booking yet"}
            </h2>

            <p className="mt-5 text-sm text-[#82766E]">
              {dashboard?.upcoming
                ? `${dashboard.upcoming.service?.service_name ?? "Service"} with ${
                    dashboard.upcoming.staff?.full_name ?? "Salon team"
                  }`
                : "Your next appointment will appear here."}
            </p>
          </article>

          <article className="border-t-4 border-[#35231E] bg-[#EEE5D7] p-8">
            <p className="text-sm text-[#82766E]">Visits this year</p>

            <h2 style={serifStyle} className="mt-6 text-4xl text-[#35231E]">
              {dashboard?.metrics.visitsThisYear ?? 0}
            </h2>

            <p className="mt-5 text-sm text-[#82766E]">
              Thank you for being a regular.
            </p>
          </article>

          <article className="border-t-4 border-[#70263E] bg-white p-8">
            <p className="text-sm text-[#82766E]">Favourite service</p>

            <h2 style={serifStyle} className="mt-6 text-3xl text-[#35231E]">
              {dashboard?.metrics.favouriteService?.name ?? "Not yet chosen"}
            </h2>

            <p className="mt-5 text-sm text-[#82766E]">
              {dashboard?.metrics.favouriteService
                ? `Booked ${dashboard.metrics.favouriteService.count} times`
                : "Book a service to discover your favourite."}
            </p>
          </article>
        </section>

        {/* Next visit */}
        <section className="mt-14 border-l-4 border-[#B89B77] bg-white p-8 md:p-12">
          <div className="flex items-center justify-between gap-4 md:flex-row md:items-end">
          <p className="text-sm font-semibold uppercase tracking-[0.25em] text-[#70263E]">
            Upcoming
          </p>
                    {cancelNotice && (
            <p role="status" className="mt-4 border border-green-200 bg-green-50 p-4 text-sm text-green-800">
              {cancelNotice}
            </p>
          )}

      <div className="flex items-center gap-3">
        {calendarLoading ? (
          <span className="text-sm text-gray-500">
            <ButtonLoading>Checking calendar...</ButtonLoading>
          </span>
        ) : calendarConnected ? (
          <>
            <span className="flex items-center gap-2 text-green-700 font-medium">
              <CheckCircle2 size={20} />
              Google Calendar Connected
            </span>

            <button
              type="button"
              onClick={disconnectGoogleCalendar}
              className="border border-[#70263E] px-4 py-2 text-[#70263E] hover:bg-[#70263E] hover:text-white transition-colors"
            >
              Disconnect
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={connectGoogleCalendar}
            className="flex items-center gap-3 bg-[#70263E] px-6 py-3 text-white font-semibold hover:bg-[#592033] transition-colors"
          >
            <Link2 size={20} />
            Connect to Google Calendar
          </button>
        )}
      </div>
          </div>
          {(() => {
            const nowNairobi = new Intl.DateTimeFormat("en-GB", {
              timeZone: "Africa/Nairobi", year: "numeric", month: "2-digit",
              day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false,
            }).formatToParts(new Date());
            const part = (type: string) => nowNairobi.find((p) => p.type === type)?.value ?? "00";
            const currentNairobi = `${part("year")}-${part("month")}-${part("day")}T${part("hour")}:${part("minute")}`;
            const upcomingAppointments = (dashboard?.appointments ?? [])
              .filter((appointment) =>
                ["pending", "confirmed", "checked_in"].includes(appointment.status) &&
                `${appointment.appointment_date}T${appointment.start_time.slice(0, 5)}` >= currentNairobi
              )
              .sort((a, b) =>
                `${a.appointment_date}T${a.start_time}`.localeCompare(`${b.appointment_date}T${b.start_time}`)
              );

            return upcomingAppointments.length > 0 ? (
              <div className="mt-5 divide-y divide-[#DDD5CC] border-t border-[#DDD5CC]">
                {upcomingAppointments.map((appointment) => (
                  <div key={appointment.appointment_id} className="flex flex-col gap-6 py-7 md:flex-row md:items-center md:justify-between">
                    <div>
                      <h2 style={serifStyle} className="text-4xl text-[#35231E]">
                        {appointment.service?.service_name ?? "Appointment"}
                      </h2>
                      <p className="mt-3 text-[#82766E]">
                        {formatDate(appointment.appointment_date)} · {appointment.start_time.slice(0, 5)} · {appointment.staff?.full_name ?? "Salon team"} · {appointment.service?.duration_minutes ?? "—"} min
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="w-fit rounded-full bg-[#EEE5D7] px-4 py-2 text-sm font-semibold text-[#70263E]">
                        {appointment.status.replace("_", " ")}
                      </span>
                      {["pending", "confirmed"].includes(appointment.status) && (
                        <button
                          type="button"
                          onClick={() => void cancelAppointment(appointment.appointment_id)}
                          disabled={cancellingId === appointment.appointment_id}
                          className="border border-[#70263E] px-4 py-2 text-sm font-semibold text-[#70263E] hover:bg-[#F2E1E1] disabled:opacity-60"
                        >
                          {cancellingId === appointment.appointment_id ? "Cancelling…" : "Cancel appointment"}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="mt-5 flex flex-col gap-6 border-t border-[#DDD5CC] pt-7 md:flex-row md:items-center md:justify-between">
                <div>
                  <h2 style={serifStyle} className="text-4xl text-[#35231E]">Your next visit</h2>
                  <p className="mt-3 text-[#82766E]">You do not have an upcoming appointment.</p>
                </div>
                <a href="#book-appointment" className="w-fit bg-[#70263E] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#5C1E32]">
                  Book an appointment
                </a>
              </div>
            );
          })()}
        </section>

        {/* Guided three-step booking experience */}
        <section id="book-appointment" className="mt-16 scroll-mt-32 md:scroll-mt-24">
          <p className="text-sm font-semibold uppercase tracking-[0.25em] text-[#70263E]">New appointment</p>
          <div className="mt-4 flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <h2 style={serifStyle} className="text-5xl leading-tight text-[#35231E] md:text-6xl">Your next visit, beautifully simple.</h2>
            <p className="max-w-sm text-lg text-[#82766E]">Choose your service, your professional, and a time that suits you.</p>
          </div>

          <div className="mt-9 grid border border-[#DDD5CC] bg-[#FCFAF6] md:grid-cols-3" aria-label="Booking progress">
            {([
              [1, "Choose a service"],
              [2, "Choose your professional"],
              [3, "Date, time & details"],
            ] as const).map(([step, label]) => (
              <button
                key={step}
                type="button"
                disabled={(step === 2 && !selectedService) || (step === 3 && (!selectedService || !selectedBarber))}
                onClick={() => setBookingStep(step)}
                aria-current={bookingStep === step ? "step" : undefined}
                className={`flex items-center gap-4 border-b-4 px-6 py-5 text-left transition md:border-r md:last:border-r-0 ${bookingStep === step ? "border-b-[#70263E] bg-white text-[#35231E]" : "border-b-transparent text-[#82766E] hover:bg-white/70"} disabled:cursor-not-allowed disabled:opacity-50`}
              >
                <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-full border text-sm ${bookingStep === step ? "border-[#70263E] bg-[#70263E] text-white" : "border-[#D7CABC]"}`}>0{step}</span>
                <span className="text-sm font-semibold">{label}</span>
              </button>
            ))}
          </div>

          <form onSubmit={handleBooking} className="mt-6 grid gap-7 border border-[#DDD5CC] bg-[#FCFAF6] p-5 md:p-9 lg:grid-cols-[minmax(0,1fr)_360px] lg:p-10">
            <div className="flex min-h-[430px] flex-col">
              {bookingStep === 1 && (
                <div>
                  <p className="text-sm font-semibold uppercase tracking-[0.18em] text-[#35231E]">Select a service</p>
                  <p className="mt-3 text-[#82766E]">Choose the treatment that feels right for this visit.</p>
                  {catalogueLoading && <Skeleton kind="services" />}
                  {!catalogueLoading && services.length === 0 && <p className="mt-8 text-[#82766E]">No services are available right now.</p>}
                  <div className="mt-8 grid gap-4 sm:grid-cols-2">
                    {services.map((service) => {
                      const active = selectedService?.service_id === service.service_id;
                      return (
                        <button key={service.service_id} type="button" aria-pressed={active}
                          onClick={() => {
                            const preferred=intent.get("studio")===slug && barbers.find(person=>person.staff_id===intent.get("staff") &&
                                (!person.services.length || person.services.includes(service.service_id)));
                            if (selectedService?.service_id !== service.service_id) {
                              setSelectedBarber(preferred || null);
                              setSelectedTime("");
                              setAvailableSlots([]);
                            }
                            rememberService(service.service_id);
                            setSelectedService(service);
                            setBookingError("");
                            setBookingSuccess("");
                            setBookingStep(preferred?3:2);
                          }}
                          className={`min-h-[165px] border p-6 text-left transition ${active ? "border-l-[6px] border-[#70263E] bg-[#F3E4E5]" : "border-[#DDD5CC] bg-white hover:border-[#70263E]"}`}>
                          <h3 className="text-xl font-semibold text-[#35231E]">{service.service_name}</h3>
                          <p className="mt-6 text-sm text-[#82766E]">{service.duration_minutes} min · {kes(service.price)}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {bookingStep === 2 && (
                <div>
                  <p className="text-sm font-semibold uppercase tracking-[0.18em] text-[#35231E]">Choose your professional</p>
                  <p className="mt-3 text-[#82766E]">Select the barber or stylist you'd like to see.</p>
                  {eligible.length === 0 && <p className="mt-8 text-[#82766E]">No professionals are available right now.</p>}
                  <div className="mt-8 grid gap-4 sm:grid-cols-2">
                    {eligible.map((barber) => {
                      const active = selectedBarber?.staff_id === barber.staff_id;
                      return (
                        <button key={barber.staff_id} type="button" aria-pressed={active}
                          onClick={() => { setSelectedBarber(barber); setSelectedTime(""); setBookingError(""); setBookingStep(3); }}
                          className={`flex items-center gap-4 border p-6 text-left transition ${active ? "border-l-[6px] border-[#70263E] bg-[#F3E4E5]" : "border-[#DDD5CC] bg-white hover:border-[#70263E]"}`}>
                          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-[#35231E] text-sm font-semibold text-white">{barber.full_name.split(" ").map((n) => n[0]).slice(0, 2).join("")}</span>
                          <span><span className="block font-semibold text-[#35231E]">{barber.full_name}</span><span className="mt-1 block text-sm capitalize text-[#82766E]">{barber.staff_type}{barber.specialty ? ` · ${barber.specialty}` : ""}</span></span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {bookingStep === 3 && (
                <div>
                  <p className="text-sm font-semibold uppercase tracking-[0.18em] text-[#35231E]">Date, time & details</p>
                  <p className="mt-3 text-[#82766E]">Choose an available time for your appointment.</p>
                  <label htmlFor="booking-date" className="mt-8 block text-sm font-semibold text-[#35231E]">Appointment date</label>
                  <input id="booking-date" type="date" value={bookingDate}
                    min={new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Nairobi", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date())}
                    onChange={(event) => { setBookingDate(event.target.value); setSelectedTime(""); }}
                    className="mt-3 w-full max-w-sm border border-[#DDD5CC] bg-white px-4 py-3 text-[#35231E] outline-none focus:border-[#70263E]" />
                  <p className="mt-8 text-sm font-semibold text-[#35231E]">Available times</p>
                  {slotsLoading && <Skeleton count={2} />}
                  {!slotsLoading && !bookingError && availableSlots.length === 0 && <p className="mt-4 text-[#82766E]">No available times for this date. Please choose another day.</p>}
                  <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {!slotsLoading && availableSlots.map((slot) => (
                      <button key={slot} type="button" onClick={() => setSelectedTime(slot)} aria-pressed={selectedTime === slot}
                        className={`border px-4 py-3 text-sm font-semibold transition ${selectedTime === slot ? "border-[#70263E] bg-[#F3E4E5] text-[#70263E]" : "border-[#DDD5CC] bg-white text-[#35231E] hover:border-[#70263E]"}`}>{slot.slice(0, 5)}</button>
                    ))}
                  </div>
                </div>
              )}

              {selectedService && !bookingSuccess && <button type="button" disabled={bookingLoading}
                className="mt-5 text-sm underline" onClick={()=>{
                  sessionStorage.removeItem("bookingIntent");
                  setSelectedService(null);setSelectedBarber(null);setBookingStep(1);setBookingError("");
                }}>Cancel selection</button>}
              {bookingError && <p role="alert" className="mt-6 border border-red-200 bg-red-50 p-4 text-sm text-red-700">{bookingError}</p>}
              {bookingSuccess && <p role="status" className="mt-6 border border-green-200 bg-green-50 p-4 text-sm text-green-700">{bookingSuccess}</p>}

              <div className="mt-auto flex items-center justify-between gap-4 border-t border-[#DDD5CC] pt-7">
                {bookingStep > 1 ? (
                  <button type="button" onClick={() => setBookingStep((bookingStep - 1) as 1 | 2)} className="border border-[#D7CABC] px-6 py-3 font-semibold text-[#35231E] hover:bg-white">← Back</button>
                ) : <span />}
                {bookingStep === 3 ? (
                  <button type="submit" disabled={bookingLoading || !selectedService || !selectedBarber || !selectedTime}
                    className="bg-[#70263E] px-8 py-4 font-semibold text-white transition hover:bg-[#5C1E32] disabled:cursor-not-allowed disabled:opacity-40">{bookingLoading ? <ButtonLoading>Confirming…</ButtonLoading> : "Confirm appointment →"}</button>
                ) : (
                  <span className="text-sm text-[#82766E]">Select an option to continue automatically →</span>
                )}
              </div>
            </div>

            <aside className="h-fit border-t-[6px] border-[#70263E] bg-white p-6 shadow-[0_16px_50px_rgba(53,35,30,0.07)] md:p-8">
              <p className="text-xs font-semibold uppercase tracking-[0.25em] text-[#70263E]">Your appointment</p>
              <h3 style={serifStyle} className="mt-8 text-4xl leading-tight text-[#35231E]">{selectedService?.service_name ?? "Your next visit"}</h3>
              <p className="mt-4 text-sm leading-6 text-[#82766E]">{selectedService ? businessName : "Select a service to begin your booking."}</p>
              <div className="mt-8 flex items-center gap-4 bg-[#F3ECE3] p-4">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[#35231E] text-xs font-bold text-white">{selectedBarber ? selectedBarber.full_name.split(" ").map((n) => n[0]).slice(0, 2).join("") : "?"}</span>
                <div className="min-w-0 flex-1"><p className="text-[10px] uppercase tracking-wider text-[#82766E]">With</p><p className="truncate text-sm font-semibold text-[#35231E]">{selectedBarber?.full_name ?? "Choose a professional"}</p></div>
                {selectedBarber && <button type="button" onClick={() => setBookingStep(2)} className="text-xs font-semibold text-[#70263E] hover:underline">Change</button>}
              </div>
              <div className="mt-8 space-y-5 border-t border-[#DDD5CC] pt-6 text-sm">
                <div className="flex justify-between gap-4"><span className="text-[#82766E]">Date</span><span className="text-right text-[#35231E]">{selectedBarber ? formatDate(bookingDate) : "—"}</span></div>
                <div className="flex justify-between gap-4"><span className="text-[#82766E]">Time</span><span className="text-[#35231E]">{selectedTime ? selectedTime.slice(0, 5) : "—"}</span></div>
                <div className="flex justify-between gap-4"><span className="text-[#82766E]">Duration</span><span className="text-[#35231E]">{selectedService ? `${selectedService.duration_minutes} min` : "—"}</span></div>
                <div className="flex justify-between gap-4 border-t border-[#DDD5CC] pt-5 font-semibold"><span className="text-[#82766E]">Total</span><span className="text-[#35231E]">{selectedService ? kes(selectedService.price) : "—"}</span></div>
              </div>
              <p className="mt-8 text-center text-xs text-[#82766E]">No payment is taken until your visit.</p>
            </aside>
          </form>
        </section>

        {/* Previous bookings */}
        <section className="mt-16 border-t-4 border-[#70263E] bg-white p-8 md:p-12">
          <p className="text-sm font-semibold uppercase tracking-[0.25em] text-[#70263E]">
            Visit history
          </p>

          <h2 style={serifStyle} className="mt-4 text-4xl text-[#35231E]">
            Previous bookings
          </h2>

          <div className="mt-8 divide-y divide-[#DDD5CC] border-t border-[#DDD5CC]">
            {dashboard?.appointments
              .filter((appointment) => appointment.status === "completed")
              .map((appointment) => (
                <article
                  key={appointment.appointment_id}
                  className="grid gap-3 py-5 md:grid-cols-[150px_1fr_1fr_auto]"
                >
                  <p className="text-sm text-[#82766E]">
                    {formatDate(appointment.appointment_date)}
                  </p>

                  <p className="font-semibold text-[#35231E]">
                    {appointment.service?.service_name ?? "Service"}
                  </p>

                  <p className="text-[#82766E]">
                    {appointment.staff?.full_name ?? "Salon team"}
                  </p>

                  <p className="font-semibold text-[#35231E]">
                    {kes(appointment.total_amount)}
                  </p>
                </article>
              ))}

            {!dashboard?.appointments.some(
              (appointment) => appointment.status === "completed"
            ) && (
              <p className="py-8 text-[#82766E]">
                Your completed appointments will appear here.
              </p>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}

export default Dashboard;
