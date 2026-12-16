import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";

export default function PhoneAuth({ register }: { register: boolean }) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [sentTo, setSentTo] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      if (sentTo) {
        const { error: verificationError } = await supabase.auth.verifyOtp({
          phone: sentTo, token: code.trim(), type: "sms",
        });
        if (verificationError) throw verificationError;
        navigate("/dashboard", { replace: true });
        return;
      }

      const number = phone.trim().replace(/[\s()-]/g, "");
      const normalized = /^(?:07|01)\d{8}$/.test(number) ? "+254" + number.slice(1) : number;
      if (!/^\+[1-9]\d{7,14}$/.test(normalized)) {
        throw new Error("Enter a phone number with its country code, for example +254.");
      }
      if (register && !name.trim()) throw new Error("Enter your full name.");
      const { error: sendError } = await supabase.auth.signInWithOtp({
        phone: normalized,
        options: { shouldCreateUser: register, data: register ? { full_name: name.trim() } : {} },
      });
      if (sendError) throw sendError;
      setSentTo(normalized);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Unable to verify your phone number.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-lg px-6 py-16">
      <h1 className="mb-6 font-serif text-4xl">{register ? "Create an account by phone" : "Sign in by phone"}</h1>
      <form onSubmit={submit} className="grid gap-4">
        {!sentTo && register && <label>Full name
          <input className="block w-full border p-3" autoComplete="name" required maxLength={120} value={name} onChange={(event) => setName(event.target.value)} />
        </label>}
        {sentTo ? <label>Code sent to {sentTo}
          <input className="block w-full border p-3" autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6}" required value={code} onChange={(event) => setCode(event.target.value)} />
        </label> : <label>Mobile number
          <input className="block w-full border p-3" type="tel" autoComplete="tel" required value={phone} onChange={(event) => setPhone(event.target.value)} />
        </label>}
        {error && <p role="alert" className="text-red-700">{error}</p>}
        <button disabled={busy} className="bg-[#70263E] p-3 font-semibold text-white">
          {busy ? "Please wait…" : sentTo ? "Verify code" : "Send SMS code"}
        </button>
        {sentTo && <button type="button" disabled={busy} onClick={() => { setSentTo(""); setCode(""); setError(""); }}>Request a new code</button>}
      </form>
      <Link className="mt-5 block underline" to={register ? "/sign-in/phone" : "/sign-up/phone"}>
        {register ? "Already registered by phone? Sign in" : "New to Bookify? Register by phone"}
      </Link>
      <Link className="mt-3 block underline" to={register ? "/sign-up" : "/sign-in"}>Continue with email</Link>
    </main>
  );
}
