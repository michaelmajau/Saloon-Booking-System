import { useContext } from "react";
import { Navigate, Outlet } from "react-router-dom";
import { BusinessContext } from "./BusinessContext";

export default function BarberRoute() {
  const member = useContext(BusinessContext);
  return member?.staff_type === "barber" ? <Outlet /> : <Navigate to="/staff/dashboard" replace />;
}
