import { WorkspaceLoading, RequestError } from "../components/Loading";
import { useEffect, useState, type ReactNode } from "react";
import { api } from "../lib/api";

type Studio = {slug:string; business_name:string};
export default function CustomerBusiness({ children }: {children:ReactNode}) {
  const [failed, setFailed] = useState(false);
  const [choices, setChoices] = useState<Studio[]>();
  const [slug, setSlug] = useState(sessionStorage.getItem("bookingSlug"));
  useEffect(() => {
    if (choices) return;
    let active = true;
    async function load() {
      const { businesses } = await api<{businesses:Studio[]}>("/businesses/customer-links");
      if (slug && !businesses.some(b => b.slug === slug)) {
        const info = await api<{business:Studio}>("/public/businesses/" + encodeURIComponent(slug)).catch(() => null);
        if (info) businesses.push(info.business);
      }
      if (!active) return;
      const selected = businesses.find(b => b.slug === slug) ?? (!slug && businesses.length === 1 ? businesses[0] : undefined);
      if (selected) sessionStorage.setItem("bookingSlug",selected.slug);
      setSlug(selected?.slug ?? null);
      setChoices(businesses);
    }
    load().catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [slug, choices]);
  if (failed) return <RequestError message="Could not load your businesses." />;
  if (!choices) return <WorkspaceLoading label="Loading your appointments..." />;
  if (!choices.length) return <p className="p-8">Open your business’s booking link to get started.</p>;
  return <>
    <label className="block bg-white p-3 text-center">Business{" "}
      <select value={slug ?? ""} onChange={e => {
        sessionStorage.setItem("bookingSlug",e.target.value);
        window.location.reload();
      }}>
        <option disabled value="">Choose a business</option>
        {choices.map(b => <option key={b.slug} value={b.slug}>{b.business_name}</option>)}
      </select>
    </label>
    {slug && children}
  </>;
}
