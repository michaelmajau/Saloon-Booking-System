import { WorkspaceLoading, RequestError } from "../components/Loading";
import { createContext, useEffect, useState } from "react";
import { Link, Navigate, Outlet } from "react-router-dom";
import { managesBusiness, memberships, hasStaffAccess, type Membership } from "../lib/business";
import { ApiError, resetRequests } from "../lib/api";
import { supabase } from "../lib/supabase";

export const BusinessContext = createContext<Membership | null>(null);

export function BusinessGate({ area }: { area: "admin" | "staff" }) {
  const [choices, setChoices] = useState<Membership[]>();
  const [selected, setSelected] = useState<Membership>();
  const [failure, setFailure] = useState(false);
  const [switching, setSwitching] = useState(false);
  const [denied, setDenied] = useState(false);
  useEffect(() => {
    let alive = true;
    const expire = () => {
      if (!alive) return;
      sessionStorage.removeItem("businessId");
      resetRequests();
      setDenied(true);
    };
    let identity: string | undefined;
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (session && identity && session.user.id !== identity) expire();
      if (session) identity = session.user.id;
      if (event === "SIGNED_OUT") expire();
    });
    window.addEventListener("business-denied", expire);
    supabase.auth.getSession().then(({ data }) => {
      if (!data.session) throw new ApiError("Session required", 401);
      identity = data.session.user.id;
      return memberships();
    }).then(members => {
      const rows = members.filter(area === "admin" ? managesBusiness : hasStaffAccess);
      if (!alive) return;
      const saved = sessionStorage.getItem("businessId");
      const current = rows.find(m => m.business_id === saved) ??
        (rows.length === 1 ? rows[0] : undefined);
      if (current) sessionStorage.setItem("businessId",current.business_id);
      else sessionStorage.removeItem("businessId");
      setChoices(rows);
      setSelected(current);
    }).catch(error => {
      if (error instanceof ApiError && [401,403].includes(error.status)) expire();
      else if (alive) setFailure(true);
    });
    return () => {
      alive = false;
      data.subscription.unsubscribe();
      window.removeEventListener("business-denied", expire);
    };
  }, [area]);

  if (switching) return <WorkspaceLoading label="Switching businesses..." />;
  if (failure && !denied) return <RequestError message="Unable to verify business access." />;
  if (area === "admin" && (denied || choices?.length === 0)) return <Navigate to="/business/login" replace />;
  if (!denied && choices?.length && !selected) return <main className="mx-auto max-w-lg space-y-4 px-6 py-20">
      <h1 className="text-3xl font-bold text-[#582033]">Choose a business</h1>
      {choices.map(m => <button key={m.business_id} className="block w-full rounded-lg border p-4 text-left hover:bg-rose-50"
        onClick={() => {
          sessionStorage.setItem("businessId", m.business_id);
          setSelected(m);
        }}>{m.businesses.business_name} ({area === "staff" ? m.staff_type : m.role}){area === "admin" && <small className="block">/book/{m.businesses.slug}</small>}</button>)}
      <button className="underline" onClick={() => void supabase.auth.signOut()}>Sign out</button>
    </main>;
  if (denied || (choices && !selected)) return <main className="p-8">
    <p>Your session or business access is unavailable.</p>
    <Link to="/team/login">Sign in to choose an active business</Link>
  </main>;
  if (!choices || !selected) return <WorkspaceLoading />;
  return <BusinessContext.Provider value={selected}>
    {choices.length > 1 && <label className="relative z-50 flex justify-end gap-2 bg-white p-2 text-sm text-slate-900">
      Business
      <select value={selected.business_id} onChange={e => {
        const next = choices.find(m => m.business_id === e.target.value);
        if (!next) return;
        setSwitching(true);
        resetRequests();
        sessionStorage.setItem("businessId",next.business_id);
        // Reset dashboard state, pending forms and caches together.
        window.location.replace(area === "staff" ? "/staff/dashboard" : "/admin/dashboard");
      }}>
        {choices.map(m => <option key={m.business_id} value={m.business_id}>{m.businesses.business_name} · {m.role}</option>)}
      </select>
    </label>}
    <Outlet />
  </BusinessContext.Provider>;
}
