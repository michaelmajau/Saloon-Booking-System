import { customerSearch } from "../lib/customerBooking";
import { WorkspaceLoading } from "../components/Loading";

import { useEffect, useState } from "react";
import { Navigate, Outlet } from "react-router-dom";
import { supabase } from "../lib/supabase";

function ProtectedRoute() {
  const [loading, setLoading] = useState(true);
  const [identity, setIdentity] = useState<string>();

  useEffect(() => {

    const { data: listener } =
      supabase.auth.onAuthStateChange((_event, session) => {
        setIdentity(session?.user.id);
        setLoading(false);
      });

    return () => {
      listener.subscription.unsubscribe();
    };
  }, []);

  if (loading) {
    return <WorkspaceLoading />;
  }

  if (!identity) {
    return <Navigate to={"/sign-in"+customerSearch()} replace />;
  }

  return <Outlet context={identity} key={identity} />;
}

export default ProtectedRoute;
