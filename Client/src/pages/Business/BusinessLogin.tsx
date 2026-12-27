import { ButtonLoading } from "../../components/Loading";
import { useState, type FormEvent } from "react";
import { CalendarCheck, Eye, EyeOff } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "../../lib/supabase";
import { managesBusiness, memberships } from "../../lib/business";

export default function BusinessLogin() {
  const navigate = useNavigate();
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    const previous = sessionStorage.getItem("temporaryLogin");
    let authenticated = false;
    try {
      if (form.has("remember")) sessionStorage.removeItem("temporaryLogin");
      else sessionStorage.setItem("temporaryLogin", "yes");
      const result = await supabase.auth.signInWithPassword({
        email: String(form.get("email")).trim(),
        password: String(form.get("password")),
      });
      if (result.error) {
        setError(result.error.status === 429 ? "Too many attempts. Please try again later."
          : result.error.code === "email_not_confirmed" ? "Confirm your email before signing in."
          : [400, 401].includes(result.error.status ?? 0) ? "Incorrect email or password." : "Sign-in unavailable. Please try again.");
        return;
      }
      authenticated = true;
      sessionStorage.removeItem("businessId");
      const choices = (await memberships()).filter(managesBusiness);
      if (!choices.length) {
        await supabase.auth.signOut({ scope: "local" });
        setError("An active owner or administrator membership is required. Staff can use team login.");
        return;
      }
      if (choices.length === 1) sessionStorage.setItem("businessId", choices[0].business_id);
      navigate("/admin/dashboard", { replace: true });
    } catch {
      setError("Could not verify business access. Check your connection and try again.");
    } finally {
      if (!authenticated) {
        if (previous) sessionStorage.setItem("temporaryLogin", previous);
        else sessionStorage.removeItem("temporaryLogin");
      }
      setBusy(false);
    }
  }

  const field = "block rounded-lg border border-[#e6dcd5] px-4 py-3 text-sm font-semibold focus-within:ring-2 focus-within:ring-[#72283e]";
  const input = "mt-1 w-full bg-transparent text-base font-normal outline-none";
  const link = "font-bold text-[#72283e] hover:underline";
  return <Portal>
        <span className="rounded-full bg-[#f4e5ea] px-3 py-1.5 text-xs font-bold tracking-wide text-[#77263f]">BUSINESS ACCESS</span>
        <h1 className="mt-5 text-4xl font-extrabold tracking-tight sm:text-[42px]">Welcome back</h1>
        <p className="mt-3 text-lg text-[#766963]">Log in to BookifyKE to manage bookings, staff and services.</p>
        <form autoComplete="off" onSubmit={submit} className="mt-6 space-y-4">
          <label className={field}>Business email
            <input className={input} name="email" type="email" autoComplete="off" placeholder="you@yourbusiness.co.ke" required />
          </label>
          <div className={field}>
            <label htmlFor="business-password">Password</label>
            <div className="flex">
              <input id="business-password" className={input} name="password" type={visible ? "text" : "password"} autoComplete="off" placeholder="Enter your password" required />
              <button type="button" aria-label={visible ? "Hide password" : "Show password"} onClick={() => setVisible(!visible)}>{visible ? <EyeOff size={20}/> : <Eye size={20}/>}</button>
            </div>
          </div>
          <div className="flex flex-wrap justify-between gap-2 text-sm">
            <label className="flex items-center gap-2"><input type="checkbox" name="remember" className="accent-[#72283e]"/>Remember me</label>
            <Link className={link} to="/forgot-password?from=business">Forgot password?</Link>
          </div>
          {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
          <button type="submit" disabled={busy} className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#70273d] py-4 font-bold text-white hover:bg-[#582033] disabled:opacity-60">
            {busy ? <ButtonLoading>Signing in...</ButtonLoading> : "Log in"}
          </button>
        </form>
        <p className="mt-6 border-t border-[#e6dcd5] pt-6 text-center text-[#766963]">New to BookifyKE? <Link className={link} to="/get-started">Register your business</Link></p>
        <p className="mt-3 text-center text-sm text-[#766963]">Are you a staff member? <Link className={link} to="/team/login">Sign in to Team Portal</Link>.</p>
  </Portal>;
}

export function Portal({ children }: { children: React.ReactNode }) {
  return <main className="grid min-h-dvh bg-white text-[#29221f] md:grid-cols-[39.5%_1fr]" style={{ fontFamily: '"Manrope:Regular", Manrope, sans-serif' }}>
    <aside className="flex flex-col justify-between gap-10 bg-[#582033] px-[5vw] py-5 text-white md:py-12">
      <Link to="/" className="flex items-center gap-2 text-2xl font-extrabold"><CalendarCheck className="rounded-lg bg-[#78283f] p-1" size={32}/> BookifyKE.</Link>
      <div className="hidden md:block">
        <p className="text-xs font-bold tracking-widest">BUILT FOR KENYAN BEAUTY BUSINESSES</p>
        <h2 className="my-5 text-[clamp(2rem,3.2vw,4rem)] leading-tight font-extrabold tracking-tight">More bookings.<br/>Less admin.</h2>
        <p className="text-lg">Manage appointments, organize your team, and grow your business in one place.</p>
        <div className="mt-8 rounded-2xl border border-white/70 bg-[#70273d] px-6 pt-6 pb-2">
          <p className="text-xs font-bold tracking-widest">YOUR BUSINESS WORKSPACE</p>
          {["Manage your appointment calendar","Set up services and staff schedules","Share your online booking page"].map((task,i) =>
            <p key={task} className="flex items-baseline gap-4 border-b border-white/60 py-4 font-semibold last:border-0"><small>0{i+1}</small>{task}</p>)}
        </div>
      </div>
      <span className="hidden text-xs font-bold tracking-widest md:block">BOOKIFYKE &nbsp; / &nbsp; BUSINESS PORTAL</span>
    </aside>
    <section className="flex flex-col justify-between gap-10 px-6 py-8 sm:px-12">
      <nav aria-label="Portal navigation" className="flex self-end rounded-full bg-[#faf5f0] p-1 text-sm font-bold text-[#72283e]">
        <Link className="rounded-full bg-[#70273d] px-3 py-2 text-white" to="/business/login">Business Portal</Link>
        <Link className="rounded-full px-3 py-2 transition-colors hover:bg-[#f4e5ea]" to="/team/login">Team Portal</Link>
      </nav>
      <div className="mx-auto w-full max-w-[32rem]">
        {children}
      </div>
      <Link to="/" className="text-center text-sm text-[#766963] hover:underline">Return to homepage</Link>
    </section>
  </main>;
}
