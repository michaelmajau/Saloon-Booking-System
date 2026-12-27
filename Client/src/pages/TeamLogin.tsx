import { ArrowRight, Eye, EyeOff, LoaderCircle } from "lucide-react";
import { Button, Heading, Logo, field, kicker } from "./staff/portal-ui";
import "./staff/staff.css";
import { hasStaffAccess, memberships } from "../lib/business";
import { teamPhone } from "../lib/teamPhone";
import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";
import Welcome from "./staff/team-studio.png";

const TeamLogin = () => {
  const navigate = useNavigate();

  const [identifier, setIdentifier] = useState("");
  const [visible, setVisible] = useState(false);
  const [checking, setChecking] = useState(true);
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);

  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    let active = true;
    async function resume() {
      try {
        const { data } = await supabase.auth.getSession();
        if (data.session && (await memberships()).some(hasStaffAccess) && active) {
          navigate("/staff/dashboard", { replace: true });
        }
      } catch {
        if (active) setErrorMessage("Could not resume your session. Please sign in again.");
      } finally {
        if (active) setChecking(false);
      }
    }
    void resume();
    return () => { active = false; };
  }, [navigate]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (loading || checking) return;
    const input = identifier.trim();
    const phone = teamPhone(input);
    if (!phone && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input)) {
      setErrorMessage("Enter a valid email or phone number. Include + and the country code outside Kenya.");
      return;
    }

    setLoading(true);
    setErrorMessage("");
    const previous = sessionStorage.getItem("temporaryLogin");
    let authenticated = false;

    try {
      sessionStorage.setItem("temporaryLogin", rememberMe ? "no" : "yes");
      const { data, error } = await supabase.auth.signInWithPassword(
        phone ? { phone, password } : { email: input.toLowerCase(), password }
      );

      if (error || !data.user) {
        setErrorMessage(error?.status === 429 ? "Too many attempts. Please try again later."
          : phone ? "Unable to sign in. Check your verified phone and password, or use your invitation email."
          : "Unable to sign in. Check your email and password.");
        return;
      }
      authenticated = true;
      sessionStorage.removeItem("businessId");
      if (phone && (!data.user.phone_confirmed_at || data.user.phone?.replace(/^\+/, "") !== phone.slice(1))) {
        await supabase.auth.signOut({ scope: "local" });
        setErrorMessage("Sign in by email and verify your phone in My Profile.");
        return;
      }
      if (!(await memberships()).some(hasStaffAccess)) {
        await supabase.auth.signOut({ scope: "local" });
        setErrorMessage("No active staff access. Ask your business owner for an invitation.");
        return;
      }
      navigate("/staff/dashboard", { replace: true });
    } catch {
      if (authenticated) await supabase.auth.signOut({ scope: "local" });
      setErrorMessage("Unable to verify staff access. Check your connection and try again.");
    } finally {
      if (!authenticated) {
        if (previous === null) sessionStorage.removeItem("temporaryLogin");
        else sessionStorage.setItem("temporaryLogin", previous);
      }
      setLoading(false);
    }
  };

  return (
    <main className="staff-portal grid min-h-dvh bg-white lg:grid-cols-2">
      <div className="flex flex-col p-6 sm:p-10 lg:p-14">
        <Logo />
        <div className="mx-auto my-auto w-full max-w-md py-12">
          <Heading
            label="Welcome back"
            title="Team Portal"
            detail="Sign in to access your appointments, schedule and staff workspace."
          />
          <form className="mt-6 grid gap-4" onSubmit={handleSubmit}>
            <label className="grid gap-1 font-bold">
              Email address or phone number
              <input
                className={field}
                type="text"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
              />
            </label>
            <div className="grid gap-1 font-bold">
              <label htmlFor="team-password">Password</label>
              <div className="relative">
              <input
                id="team-password"
                className={field + " pr-12"}
                type={visible ? "text" : "password"}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button type="button" aria-label={visible ? "Hide password" : "Show password"}
                className="absolute inset-y-0 right-0 grid w-11 place-items-center text-[#70243c] transition-colors hover:text-black"
                onClick={() => setVisible(!visible)}>
                {visible ? <EyeOff size={19}/> : <Eye size={19}/>}
              </button>
              </div>
            </div>
            <div className="flex flex-wrap justify-between items-center">
              <label className="flex gap-2 items-center min-h-11">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                />
                Remember me
              </label>
              <Link className="text-[#70243c] font-bold" to="/forgot-password?from=team">
                Forgot password?
              </Link>
            </div>
            {errorMessage && (
              <p role="alert" className="bg-[#f6edf0] p-3 rounded-lg">
                {errorMessage}
              </p>
            )}
            <Button variant="primary" type="submit" disabled={checking || loading}>
              {checking ? "Checking session…" : loading ? "Signing in…" : "Sign in"}
              {checking || loading ? <LoaderCircle className="motion-safe:animate-spin" size={16}/> : <ArrowRight size={16} />}
            </Button>
          </form>
          <p className="mt-5 text-[#645b57]">
            New employee? Use the invitation sent by your business owner.
          </p>
          <Link to="/business/login" className="inline-block py-4 font-bold text-[#70243c]">
            Return to Business Portal
          </Link>
        </div>
      </div>
      <div className="relative hidden min-h-[400px] overflow-hidden bg-[#3d2026] lg:block">
        <img src={Welcome} alt="" className="absolute inset-0 size-full object-cover" />
        <div className="absolute inset-x-0 bottom-0 bg-linear-to-t from-black via-black/85 to-transparent p-12 pt-28 text-white">
          <p className={`${kicker} text-[#ffe0b4]`}>TEAM PORTAL</p>
          <h2 className="mt-2 font-display text-4xl">BookifyKE</h2>
          <p className="mt-2">A workspace built for the people behind every great appointment.</p>
        </div>
      </div>
    </main>
  );
};

export default TeamLogin;
