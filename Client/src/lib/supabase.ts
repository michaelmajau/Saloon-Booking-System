import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

if (!supabaseUrl || !supabaseKey) {
  throw new Error("Missing Supabase frontend configuration");
}

export const supabase = createClient(supabaseUrl, supabaseKey);

supabase.auth.onAuthStateChange((event) => {
  if (event === "SIGNED_OUT") {
    sessionStorage.removeItem("businessId");
    sessionStorage.removeItem("bookingSlug");
  }
});
