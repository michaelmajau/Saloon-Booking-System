import { ArrowRight } from "lucide-react";
import { Button, Heading, Logo, field, kicker } from "./staff/portal-ui";
import "./staff/staff.css";
import { memberships } from "../lib/business";
import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";
import Welcome from "./staff/team-studio.png";

const TeamLogin = () => {
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);

  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (loading) return;

    setLoading(true);
    setErrorMessage("");

    try {
      sessionStorage.setItem("temporaryLogin", rememberMe ? "no" : "yes");
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });

      if (error || !data.user) {
        setErrorMessage(error?.message ?? "Unable to sign in.");
        return;
      }

      const options = (await memberships()).filter((m) => m.staff_type);
      const current =
        options.find((m) => m.business_id === sessionStorage.getItem("businessId")) ?? options[0];
      if (!current) {
        await supabase.auth.signOut();
        setErrorMessage("No active business access for this workspace.");
        return;
      }
      sessionStorage.setItem("businessId", current.business_id);
      navigate("/staff/dashboard", { replace: true });
    } catch (error) {
      console.error("Team login error:", error);

      await supabase.auth.signOut();
      setErrorMessage("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="staff-portal grid min-h-dvh bg-white lg:grid-cols-2">
      <div className="flex flex-col p-6 sm:p-10 lg:p-14">
        <Logo />
        <div className="mx-auto my-auto w-full max-w-md py-12">
          <Heading
            label="BOOKIFYKE · STAFF ACCESS"
            title="Team Portal"
            detail="Access your appointments, schedule and workspace."
          />
          <form className="mt-6 grid gap-4" onSubmit={handleSubmit}>
            <label className="grid gap-1 font-bold">
              Work email
              <input
                className={field}
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
            <label className="grid gap-1 font-bold">
              Password
              <input
                className={field}
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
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
            <Button variant="primary" type="submit" disabled={loading}>
              {loading ? "Signing in…" : "Sign in"}
              <ArrowRight size={16} />
            </Button>
          </form>
          <p className="mt-5 text-[#645b57]">
            New employee? Use the invitation sent by your business owner.
          </p>
          <Link to="/business/login" className="inline-block py-4 font-bold text-[#70243c]">
            Business owner or admin sign in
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
