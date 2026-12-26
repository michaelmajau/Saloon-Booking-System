import { validStudio } from "../lib/customerBooking";
import { WorkspaceLoading, RequestError } from "../components/Loading";
import { useEffect, useState, type ReactNode } from "react";
import { api } from "../lib/api";
import { CalendarDays, Scissors } from "lucide-react";
import { Link } from "react-router-dom";

type Studio = {slug:string; business_name:string};
export default function CustomerBusiness({ children }: {children:(studio:Studio)=>ReactNode}) {
  const [failed, setFailed] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const updateNavbar = () => setScrolled(window.scrollY > 30);
    updateNavbar();
    window.addEventListener("scroll", updateNavbar, { passive: true });
    return () => window.removeEventListener("scroll", updateNavbar);
  }, []);

  const [choices, setChoices] = useState<Studio[]>();
  const [slug, setSlug] = useState(()=>new URLSearchParams(location.search).get("studio") ?? sessionStorage.getItem("bookingSlug"));
  useEffect(() => {
    if (choices) return;
    let active = true;
    async function load() {
      if(slug!==null && !validStudio(slug)){
        sessionStorage.removeItem("bookingSlug");
        throw Error("Invalid studio");
      }
      const { businesses:linked } = await api<{businesses:Studio[]}>("/businesses/customer-links");
      const businesses=[...linked];
      if (slug && !businesses.some(b => b.slug === slug)) {
        const info = await api<{business:Studio}>("/public/businesses/" + encodeURIComponent(slug)).catch(() => null);
        if (info) businesses.push(info.business);
      }
      if (!active) return;
      if(slug && !businesses.some(b=>b.slug===slug)){
        sessionStorage.removeItem("bookingSlug");
        setFailed(true);
        return;
      }
      const selected = businesses.find(b => b.slug === slug) ?? (!slug && businesses.length === 1 ? businesses[0] : undefined);
      if (selected) sessionStorage.setItem("bookingSlug",selected.slug);
      setSlug(selected?.slug ?? null);
      setChoices(businesses);
    }
    load().catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [slug, choices]);
  if (failed) return <RequestError message="This booking link is unavailable. Please reopen the business website." />;
  if (!choices) return <WorkspaceLoading label="Loading your appointments..." />;
  if (!choices.length) return <p className="p-8">Open your business’s booking link to get started.</p>;
  const studio = choices.find(b => b.slug === slug);
  return <>
    <nav aria-label="Customer" className={`sticky top-0 z-50 grid grid-cols-[1fr_auto] items-center gap-3 border-b px-[5%] py-3 transition-colors duration-300 motion-reduce:transition-none md:grid-cols-3 ${
      scrolled
        ? "border-[#5C443A] bg-[#35231E] text-[#FFF8F0] [color-scheme:dark]"
        : "border-[#DDD5CC] bg-[#F7F5F1] text-[#35231E]"
    }`}>
      <Link to={studio?"/book/"+studio.slug:"/"} aria-label={studio?"Back to "+studio.business_name+" website":"Bookify home"} className="flex w-fit items-center gap-3 font-serif text-[26px] tracking-[-0.04em]">
        <Scissors size={24} strokeWidth={1.8} className={scrolled ? "text-current" : "text-[#70263E]"} />
        Bookify
      </Link>
      <div className="col-span-2 row-start-2 flex min-w-0 items-center justify-center gap-3 font-semibold md:col-span-1 md:col-start-2 md:row-start-1">
        {studio && <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-[#306649] ring-2 ring-[#DFE6DD]" />}
        {studio && choices.length === 1 ? (
          <span className="truncate">{studio.business_name}</span>
        ) : (
          <select
            aria-label="Choose a business"
            className="min-w-0 cursor-pointer bg-transparent"
            value={slug ?? ""}
            onChange={e => {
              sessionStorage.setItem("bookingSlug", e.target.value);
              window.location.replace("/dashboard");
            }}
          >
            <option disabled value="">Choose a business</option>
            {choices.map(b => <option key={b.slug} value={b.slug}>{b.business_name}</option>)}
          </select>
        )}
      </div>
      {studio && (
        <a href="#book-appointment" aria-label="Book an appointment" className={`inline-flex items-center gap-2 justify-self-end rounded-sm border px-4 py-2.5 text-sm font-semibold transition-colors duration-300 motion-reduce:transition-none ${
          scrolled
            ? "border-[#F7F0E5] bg-[#F7F0E5] text-[#35231E] hover:bg-[#E7D8CC]"
            : "border-[#35231E] bg-[#70263E] text-white hover:bg-[#5C1E32]"
        }`}>
          <CalendarDays size={17} />
          <span className="hidden sm:inline">Book an appointment</span>
          <span className="sm:hidden">Book</span>
        </a>
      )}
    </nav>
    {studio && children(studio)}
  </>;
}
