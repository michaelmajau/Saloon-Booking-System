import { lazy } from "react";

export const GetStarted = lazy(() => import("./pages/Business/GetStarted"));
export const BusinessLogin = lazy(() => import("./pages/Business/BusinessLogin"));
export const BookingPage = lazy(() => import("./pages/Business/BookingPage"));
export const Signup = lazy(() => import("./pages/Signup"));
export const Signin = lazy(() => import("./pages/Signin"));
export const Dashboard = lazy(() => import("./pages/Dashboard"));
export const TeamLogin = lazy(() => import("./pages/TeamLogin"));
export const AdminLayout = lazy(() => import("./pages/Admin/AdminLayout"));
export const AdminDashboard = lazy(() => import("./pages/Admin/AdminDashboard"));
export const AdminCalendar = lazy(() => import("./pages/Admin/AdminCalendar"));
export const AdminFinance = lazy(() => import("./pages/Admin/AdminFinance"));
export const AdminNotifications = lazy(() => import("./pages/Admin/AdminNotifications"));
export const AdminSettings = lazy(() => import("./pages/Admin/AdminSettings"));
export const AdminTeam = lazy(() => import("./pages/Admin/AdminTeam"));
export const AdminPOS = lazy(() => import("./pages/Admin/AdminPOS"));
export const CustomersPage = lazy(() => import("./pages/Admin/AdminDirectory").then(m => ({default:m.CustomersPage})));
export const InventoryPage = lazy(() => import("./pages/Admin/AdminDirectory").then(m => ({default:m.InventoryPage})));
export const AdminOperations = lazy(() => import("./pages/Admin/AdminOperations"));
export const StaffDashboard = lazy(() => import("./pages/StaffDashboard"));

export const SetStaffPassword = lazy(() => import("./pages/SetStaffPassword"));
export const ForgotPassword = lazy(() => import("./pages/ForgotPassword"));
export const Help = lazy(() => import("./pages/Help"));
export const Reports = lazy(() => import("./pages/Admin/Reports"));
export const AuditLogs = lazy(() => import("./pages/Admin/AuditLogs"));
