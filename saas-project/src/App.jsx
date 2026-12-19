import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";

import Dashboard from "./pages/dashboard/Dashboard";
import AdminDashboard from "./pages/dashboard/AdminDashboard";
import ManagerDashboard from "./pages/dashboard/ManagerDashboard";
import EmployeeDashboard from "./pages/dashboard/EmployeeDashboard";
import InternDashboard from "./pages/dashboard/InternDashboard";
import Landing from "./pages/Landing";
import Projects from "./pages/dashboard/projects";
import Employees from "./pages/dashboard/Employees";
import Tasks from "./pages/dashboard/Tasks";
import Reports from "./pages/dashboard/Reports";
import ChangePassword from "./pages/dashboard/ChangePassword";
import Departments from "./pages/dashboard/Departments";
import SuperAdminDashboard from "./pages/dashboard/SuperAdminDashboard";
import SettingsPage from "./pages/dashboard/Settings";
import HelpCenter from "./pages/dashboard/HelpCenter";
import Notifications from "./pages/dashboard/Notifications";
import Profile from "./pages/dashboard/Profile";
import Login from "./pages/auth/Login";
import Register from "./pages/auth/Register";
import ForgotPassword from "./pages/auth/ForgotPassword";
import ResetPassword from "./pages/auth/ResetPassword";
import ProtectedRoute from "./components/ProtectedRoute";
import { SearchProvider } from "./context/SearchContext";
import { ThemeProvider } from "./context/ThemeContext";
import { LanguageProvider } from "./context/LanguageContext";

const STAFF_ROLES = ["company_admin", "manager", "employee", "intern"];

function App() {
  return (
    <ThemeProvider>
      <LanguageProvider>
        <BrowserRouter>
          <SearchProvider>
            <Routes>
              {/* Public pages */}
              <Route path="/" element={<Landing />} />
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
              <Route path="/forgot-password" element={<ForgotPassword />} />
              <Route path="/reset-password" element={<ResetPassword />} />

              {/* Each role has its own dashboard page. */}
              <Route element={<ProtectedRoute allowedRoles={["company_admin"]} />}>
                <Route path="/dashboard/admin" element={<AdminDashboard />} />
              </Route>
              <Route element={<ProtectedRoute allowedRoles={["manager"]} />}>
                <Route path="/dashboard/manager" element={<ManagerDashboard />} />
              </Route>
              <Route element={<ProtectedRoute allowedRoles={["employee"]} />}>
                <Route path="/dashboard/employee" element={<EmployeeDashboard />} />
              </Route>
              <Route element={<ProtectedRoute allowedRoles={["intern"]} />}>
                <Route path="/dashboard/intern" element={<InternDashboard />} />
              </Route>

              {/* Shared staff pages. The API limits the data by role. */}
              <Route element={<ProtectedRoute allowedRoles={STAFF_ROLES} />}>
                <Route path="/dashboard" element={<Dashboard />} />
                <Route path="/notifications" element={<Notifications />} />
                <Route path="/profile" element={<Profile />} />
                <Route path="/projects" element={<Projects />} />
                <Route path="/tasks" element={<Tasks />} />
                <Route path="/help-center" element={<HelpCenter />} />
                <Route path="/settings" element={<SettingsPage />} />
                <Route path="/reports" element={<Reports />} />
                <Route path="/change-password" element={<ChangePassword />} />
                <Route path="/departments" element={<Departments />} />
                <Route path="/employees" element={<Employees />} />
              </Route>

              {/* Super admin only */}
              <Route element={<ProtectedRoute allowedRoles={["super_admin"]} />}>
                <Route path="/super-admin" element={<SuperAdminDashboard />} />
              </Route>

              {/* Unknown pages */}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </SearchProvider>
        </BrowserRouter>
      </LanguageProvider>
    </ThemeProvider>
  );
}

export default App;
