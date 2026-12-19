import AdminDashboard from "./AdminDashboard";

// Employee dashboard: uses the same layout as the admin dashboard.
// The API still sends only the projects and tasks of this employee.
export default function EmployeeDashboard() {
  return <AdminDashboard />;
}
