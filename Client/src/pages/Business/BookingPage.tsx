import { Skeleton, RequestError, EmptyState } from "../../components/Loading";
import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { api, kes } from "../../lib/api";

type Business = { business_name: string; address: string | null; county: string | null };
type Service = { service_id: string; service_name: string; price: number; duration_minutes: number };
type Professional = { staff_id: string; full_name: string };

export default function BookingPage() {
  const { slug } = useParams();
  return <Schedule key={slug} base={"/public/businesses/" + encodeURIComponent(slug ?? "")} />;
}

function Schedule({ base }: { base: string }) {
  const [business, setBusiness] = useState<Business>();
  const [services, setServices] = useState<Service[]>([]);
  const [team, setTeam] = useState<Professional[]>([]);
  const [failed, setFailed] = useState(false);
  const [serviceId, setService] = useState("");
  const [staffId, setStaff] = useState("");
  const [date, setDate] = useState("");
  const [result, setResult] = useState<{query:string; slots:string[] | null}>();
  const query = new URLSearchParams({ serviceId, staffId, date }).toString();
  const ready = Boolean(serviceId && staffId && date);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    Promise.all([
      api<{business: Business}>(base,{signal}),
      api<{services: Service[]}>(base + "/services",{signal}),
      api<{staff: Professional[]}>(base + "/staff",{signal}),
    ]).then(([info, menu, team]) => {
      setBusiness(info.business);
      setServices(menu.services);
      setTeam(team.staff);
    }).catch(() => { if (!signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [base]);

  useEffect(() => {
    if (!ready) return;
    const controller = new AbortController();
    const { signal } = controller;
    setResult(undefined);
    api<{slots:string[]}>(base + "/availability?" + query,{signal})
      .then(({slots}) => setResult({query,slots}))
      .catch(() => { if (!signal.aborted) setResult({query,slots:null}); });
    return () => controller.abort();
  }, [base,query,ready]);

  if (!business) return <main className="mx-auto max-w-xl p-8">{failed ? <RequestError message="This booking link is unavailable." /> : <Skeleton kind="services" label="Loading available services..." />}</main>;
  return <main className="mx-auto max-w-xl space-y-6 px-6 py-12 text-slate-900">
    <header><h1 className="text-3xl font-bold">{business.business_name}</h1>
      <p>{[business.address,business.county].filter(Boolean).join(", ")}</p></header>
    <a className="inline-block rounded-lg bg-teal-800 px-5 py-3 text-white" href="/dashboard"
      onClick={() => sessionStorage.setItem("bookingSlug",decodeURIComponent(base.split("/").pop()!))}>
      Book an appointment
    </a>
    <h2 className="text-xl font-semibold">Check availability</h2>
    {!services.length || !team.length ? <EmptyState>No appointments are available online yet.</EmptyState> : <>
      <label className="block">Service
        <select className="block w-full rounded-lg border p-3" value={serviceId} onChange={e => setService(e.target.value)}>
          <option value="">Select a service</option>
          {services.map(s => <option key={s.service_id} value={s.service_id}>{s.service_name} · {s.duration_minutes} min · {kes(s.price)}</option>)}
        </select>
      </label>
      <label className="block">Professional
        <select className="block w-full rounded-lg border p-3" value={staffId} onChange={e => setStaff(e.target.value)}>
          <option value="">Select a professional</option>
          {team.map(s => <option key={s.staff_id} value={s.staff_id}>{s.full_name}</option>)}
        </select>
      </label>
      <label className="block">Date
        <input className="block w-full rounded-lg border p-3" type="date" min={new Date(Date.now()+10800000).toISOString().slice(0,10)} value={date} onChange={e => setDate(e.target.value)} />
      </label>
      {ready && <section aria-live="polite"><h3>Available times in Nairobi</h3>
        {result?.query !== query ? <Skeleton count={2} /> : !result.slots ? <RequestError message="Could not load times." /> :
          !result.slots.length ? "No times available." : <ul className="mt-3 flex flex-wrap gap-3">
            {result.slots.map(slot => <li className="rounded-lg bg-teal-50 px-4 py-2" key={slot}>{slot}</li>)}
          </ul>}
      </section>}
    </>}
  </main>;
}
