import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

if (!supabaseUrl || !supabaseKey) {
  throw new Error("Missing Supabase frontend configuration");
}

// Capture Auth links before Supabase consumes the URL fragment.
function linkToken(path: string, type: string) {
  if (location.pathname !== path) return null;
  const hash = new URLSearchParams(location.hash.slice(1));
  const query = new URLSearchParams(location.search);
  if ([hash, query].some(params => params.has("error") || params.has("error_code"))) return null;
  return hash.get("type") === type ? hash.get("access_token") : null;
}
let invitation = linkToken("/auth/set-password", "invite");
let recovery = linkToken("/reset-password", "recovery");

export const supabase = createClient(supabaseUrl, supabaseKey, {
  global: {
    fetch: (url, init) => {
      const timeout = AbortSignal.timeout(30000);
      return fetch(url, { ...init, signal: init?.signal ? AbortSignal.any([init.signal, timeout]) : timeout });
    },
  },
  auth: {
    storage: {
      getItem: key => sessionStorage.getItem(key) ?? localStorage.getItem(key),
      setItem(key, value) {
        const temporary = sessionStorage.getItem("temporaryLogin") === "yes";
        (temporary ? sessionStorage : localStorage).setItem(key, value);
        (temporary ? localStorage : sessionStorage).removeItem(key);
      },
      removeItem(key) {
        sessionStorage.removeItem(key);
        localStorage.removeItem(key);
      },
    },
  },
});

async function linkUser(token: string | null) {
  if (!token) return null;
  const { data: { session } } = await supabase.auth.getSession();
  return session?.access_token === token ? session.user.id : null;
}
export const invitedUser = linkUser(invitation).catch(() => null);
export const recoveryUser = linkUser(recovery).catch(() => null);
invitation = recovery = null;

let currentUser: string | undefined;
supabase.auth.onAuthStateChange((event, session) => {
  const switched = currentUser && currentUser !== session?.user.id;
  currentUser = session?.user.id;
  if (event === "SIGNED_OUT") {
    sessionStorage.removeItem("temporaryLogin");
  }
  if (switched || event === "SIGNED_OUT") {
    sessionStorage.removeItem("businessId");
    sessionStorage.removeItem("bookingSlug");
    sessionStorage.removeItem("bookingIntent");
  }
});
