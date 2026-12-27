import {
  GetStarted,
  BusinessLogin,
  BookingPage,
  Signup,
  Signin,
  Dashboard,
  TeamLogin,
  AdminLayout,
  AdminDashboard,
  AdminCalendar,
  AdminFinance,
  AdminNotifications,
  AdminSettings,
  AdminTeam,
  AdminPOS,
  CustomersPage,
  InventoryPage,
  AdminOperations,
  StaffDashboard,
  SetStaffPassword,
  ForgotPassword,
  Help,
  Reports,
  AuditLogs,
} from "./routePages";
import CustomerBusiness from "./components/CustomerBusiness";
import { Navigate, createBrowserRouter } from "react-router-dom";
import {CustomerAuthLayout, RecoveryLayout} from "./layouts/CustomerAuthLayout";
import MainLayout from "./layouts/Mainlayout";
import LandingPage from "./pages/Marketing/LandingPage";
import AuthCallback from "./pages/AuthCallback";
import ProtectedRoute from "./components/ProtectedRoute";
import AdminRoute from "./components/AdminRoute";
import StaffRoute from "./components/StaffRoute";

import ResetPassword from "./pages/ResetPassword";

import ModuleUnavailable from "./components/ModuleUnavailable";

const routes = [
  { path: "/team/login", element: <TeamLogin /> },
  { path: "/business/login", element: <BusinessLogin /> },
  { path: "/book/:slug", element: <BookingPage /> },
  {
    path: "/",
    element: <LandingPage />,
  },
  { path: "/business/register", element: <Navigate to="/get-started" replace /> },
  { path: "/get-started", element: <GetStarted /> },
  {
    element: <CustomerAuthLayout />,
    children: [
      { path: "/signup", element: <Signup /> },
      { path: "/sign-up", element: <Signup /> },
      { path: "/book", element: <Signup /> },
      { path: "/sign-in", element: <Signin /> },
      { path: "/auth/callback", element: <AuthCallback /> },
    ],
  },
  {
    element: <RecoveryLayout />,
    children: [
      { path: "/forgot-password", element: <ForgotPassword /> },
      { path: "/reset-password", element: <ResetPassword /> },
    ],
  },
  {
    element: <MainLayout />,
    children: [
      { path: "/studio", element: <h1>Our Studio</h1> },

      { path: "/auth/set-password", element: <SetStaffPassword /> },
      { path: "/help", element: <Help /> },
    ],
  },

  // The dashboard supplies its own studio navigation.
  {
    element: <ProtectedRoute />,
    children: [
      {
        path: "/dashboard",
        element: <CustomerBusiness>{studio=><Dashboard businessName={studio.business_name}/>}</CustomerBusiness>,
      },
    ],
  },

  {
    path: "/staff",
    element: <StaffRoute />,
    children: [
      { index: true, element: <Navigate to="/staff/dashboard" replace /> },
      { path: "barber", element: <Navigate to="/staff/dashboard" replace /> },
      ...["dashboard", "appointments", "calendar", "customers", "services", "availability",
        "earnings", "performance", "notifications", "profile", "help"]
        .map(path => ({path, element: <StaffDashboard />})),
    ],
  },

  // ADMIN ROUTES
  {
    path: "/admin",
    element: <AdminRoute />,
    children: [
      {
        element: <AdminLayout />,
        children: [
          { index: true, element: <AdminDashboard /> },
          { path: "dashboard", element: <AdminDashboard /> },
          { path: "calendar", element: <AdminCalendar /> },
          { path: "pos", element: <AdminPOS /> },
          { path: "customers", element: <CustomersPage /> },
          { path: "inventory", element: <InventoryPage /> },
          { path: "transactions", element: <AdminFinance key="transactions" mode="transactions" /> },
          { path: "expenses", element: <AdminFinance key="expenses" mode="expenses" /> },
          { path: "notifications", element: <AdminNotifications /> },
          { path: "appointments", element: <AdminOperations mode="appointments" /> },
          { path: "team", element: <AdminTeam /> },
          { path: "services", element: <AdminOperations mode="services" /> },
          { path: "settings", element: <AdminSettings /> },
          { path: "reports", element: <Reports /> },
          { path: "audit-logs", element: <AuditLogs /> },
        ],
      },
    ],
  },
];

const router = createBrowserRouter([{ errorElement: <ModuleUnavailable />, children: routes }]);

export default router;
