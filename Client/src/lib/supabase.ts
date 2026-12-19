import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

if (!supabaseUrl || !supabaseKey) {
  throw new Error("Missing Supabase frontend configuration");
}

export const supabase = createClient(supabaseUrl, supabaseKey, {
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

supabase.auth.onAuthStateChange((event) => {
  if (event === "SIGNED_OUT") {
    sessionStorage.removeItem("temporaryLogin");
    sessionStorage.removeItem("businessId");
    sessionStorage.removeItem("bookingSlug");
  }
});
