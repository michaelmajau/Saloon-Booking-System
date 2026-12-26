import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

if (!supabaseUrl || !supabaseKey) {
  throw new Error("Missing Supabase frontend configuration");
}

// Capture the invite before Supabase consumes the URL fragment.
function readInvitation() {
  if (location.pathname !== "/auth/set-password") return null;
  const hash = new URLSearchParams(location.hash.slice(1));
  const query = new URLSearchParams(location.search);
  if ([hash, query].some(params => params.has("error") || params.has("error_code"))) return null;
  return hash.get("type") === "invite" ? hash.get("access_token") : null;
}
let invitation = readInvitation();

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

export const invitedUser = invitation
  ? supabase.auth.getSession().then(({data:{session}}) =>
      session && session.access_token === invitation ? session.user.id : null
    ).catch(()=>null).finally(()=>{ invitation=null; })
  : Promise.resolve(null);

supabase.auth.onAuthStateChange((event) => {
  if (event === "SIGNED_OUT") {
    sessionStorage.removeItem("temporaryLogin");
    sessionStorage.removeItem("businessId");
    sessionStorage.removeItem("bookingSlug");
    sessionStorage.removeItem("bookingIntent");
  }
});
