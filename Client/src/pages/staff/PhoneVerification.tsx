import { useState, type FormEvent } from "react";
import { supabase } from "../../lib/supabase";
import { teamPhone } from "../../lib/teamPhone";
import { Button, field, Section } from "./portal-ui";

export function PhoneVerification() {
  const [number, setNumber] = useState("");
  const [pending, setPending] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const phone = teamPhone(number);
    setMessage("");
    setError("");
    if (!phone) return setError("Enter a Kenyan mobile number or include the international country code.");
    const code = String(new FormData(event.currentTarget).get("code") ?? "").trim();
    setBusy(true);
    try {
      if (!pending) {
        const { error } = await supabase.auth.updateUser({ phone });
        if (error) throw error;
        setPending(phone);
      } else {
        const { data, error } = await supabase.auth.verifyOtp({ phone: pending, token: code, type: "phone_change" });
        if (error || !data.user?.phone_confirmed_at || data.user.phone?.replace(/^\+/, "") !== pending.slice(1))
          throw new Error("Phone confirmation failed");
        setMessage(`Verified ${pending}. You can now sign in with this number and your password.`);
        setPending("");
        setNumber("");
      }
    } catch {
      setError(pending ? "Could not verify the code. Check it or request a new one."
        : "Unable to send a code. Check the number or try again later. Email sign-in is still available.");
    } finally {
      setBusy(false);
    }
  }

  return <Section title="Phone sign-in" detail="Verify a number to add or replace your sign-in phone. Your contact number stays separate.">
    <form className="grid gap-3 px-5 pb-5" onSubmit={submit}>
      <label>Sign-in phone
        <input className={field} type="tel" autoComplete="tel" required value={number}
          readOnly={!!pending || busy} onChange={e => setNumber(e.target.value)} />
      </label>
      {pending && <label>SMS code sent to {pending}
        <input className={field} required name="code" inputMode="numeric" autoComplete="one-time-code" />
      </label>}
      {error && <p role="alert">{error}</p>}
      {message && <p role="status">{message}</p>}
      <Button type="submit" disabled={busy}>{busy ? "Please wait…" : pending ? "Verify code" : "Send verification code"}</Button>
      {pending && <button type="button" disabled={busy} onClick={() => {
        setPending("");
        setError("");
      }}>Change number or request another code</button>}
    </form>
  </Section>;
}
