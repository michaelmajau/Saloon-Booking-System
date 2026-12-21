import { ButtonLoading, Skeleton } from "../../components/Loading";
import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../../lib/api";
import { supabase } from "../../lib/supabase";
import { Portal } from "./BusinessLogin";

export default function GetStarted() {
  const navigate = useNavigate();
  const [account, setAccount] = useState<string | null>();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [emailAddress, setEmailAddress] = useState("");
  const [pending, setPending] = useState(false);
  const [retried, setRetried] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const emailRedirectTo = window.location.origin + "/get-started";

  useEffect(() => {
    if (!seconds) return;
    const timer = window.setTimeout(() => setSeconds(seconds - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [seconds]);
  const [existing, setExisting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_, session) => {
      setAccount(session?.user.email ?? null);
      const draft = session?.user.user_metadata?.business_name;
      if (typeof draft === "string") setName(current => current || draft);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  async function resend() {
    if (busy || seconds || !emailAddress) return;
    setBusy(true);
    setError("");
    setRetried(false);
    try {
      const { error } = await supabase.auth.resend({
        type: "signup", email: emailAddress, options: { emailRedirectTo },
      });
      if (error) throw error;
      setRetried(true);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not request another link. Please try again.");
    } finally {
      setSeconds(60);
      setBusy(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      if (!account) {
        const email = String(form.get("email")).trim();
        const password = String(form.get("password"));
        const result = existing
          ? await supabase.auth.signInWithPassword({ email, password })
          : await supabase.auth.signUp({ email, password, options: {
              emailRedirectTo,
              data: { full_name: String(form.get("fullName")).trim(), business_name: name.trim() },
            } });
        if (result.error && result.error.code !== "email_not_confirmed") throw result.error;
        if (!result.data.session) {
          setEmailAddress(email);
          setPending(true);
          setRetried(false);
          if (!existing) setSeconds(60);
          return;
        }
      }
      const business = await api<{business_id: string}>("/businesses/register", {
        method: "POST", body: JSON.stringify({ businessName: name.trim() }),
      });
      sessionStorage.setItem("businessId", business.business_id);
      navigate("/admin/dashboard", { replace: true });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to register. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const field = "block rounded-lg border border-[#e6dcd5] px-4 py-3 text-sm font-semibold focus-within:ring-2 focus-within:ring-[#72283e]";
  const input = "mt-1 block w-full text-base font-normal outline-none";
  return <Portal>
    <span className="rounded-full bg-[#f4e5ea] px-3 py-1.5 text-xs font-bold text-[#77263f]">GET STARTED</span>
    <h1 className="my-5 text-4xl font-extrabold tracking-tight">{account || existing ? "Register your business" : "Create an admin account"}</h1>
    {account === undefined ? <Skeleton kind="form" /> : pending && !account ?
      <div className="space-y-4">
        <p className="break-words">If <strong>{emailAddress}</strong> needs confirmation, check your inbox and spam folder for a link. If you already confirmed this address, use your existing account below.</p>
        {retried && <p role="status">Confirmation requested. Delivery may take a few minutes.</p>}
        {error && <p role="alert" className="text-red-800">{error}</p>}
        <button type="button" disabled={busy || seconds > 0} onClick={resend} className="w-full rounded-lg bg-[#70273d] py-4 font-bold text-white disabled:opacity-60">
          {busy ? <ButtonLoading>Requesting...</ButtonLoading> : seconds ? `Resend in ${seconds}s` : "Resend confirmation email"}
        </button>
        <button disabled={busy} className="underline" onClick={() => {setPending(false); setError("");}}>Edit email address</button>
      </div> :
      <form className="space-y-4" onSubmit={submit}>
        {account ? <p>Signed in as {account} <button type="button" className="underline" onClick={() => void supabase.auth.signOut({scope:"local"})}>Switch account</button></p> :
          !existing && <label className={field}>Full name<input className={input} name="fullName" required pattern=".*\S.*" autoComplete="name" /></label>}
        <label className={field}>Business name<input className={input} value={name} onChange={e=>setName(e.target.value)} required maxLength={120} pattern=".*\S.*" placeholder="e.g. Zuri Beauty Studio" /></label>
        {!account && <>
          <label className={field}>Business email<input className={input} type="email" name="email" defaultValue={emailAddress} autoComplete="off" required /></label>
          <label className={field}>Password<input className={input} type="password" name="password" autoComplete={existing ? "current-password" : "new-password"} minLength={existing ? 1 : 8} required placeholder={existing ? "Enter your password" : "At least 8 characters"} /></label>
        </>}
        {error && <p role="alert" className="text-red-800">{error}</p>}
        <button disabled={busy} className="w-full rounded-lg bg-[#70273d] py-4 font-bold text-white disabled:opacity-60">{busy ? <ButtonLoading>Setting up your business...</ButtonLoading> : account || existing ? "Create business" : "Create admin account"}</button>
      </form>}
    {!account && !pending && <button className="mt-5 block text-[#70273d] underline" onClick={()=>{setExisting(!existing);setPending(false);setError("");}}>{existing ? "Create a new account" : "Use an existing account"}</button>}
    {pending && !account && <button disabled={busy} className="mt-5 block text-[#70273d] underline" onClick={() => {setExisting(true); setPending(false); setError("");}}>Use an existing account</button>}
    <Link className="mt-5 block font-bold text-[#70273d]" to="/business/login">Back to business login</Link>
  </Portal>;
}
