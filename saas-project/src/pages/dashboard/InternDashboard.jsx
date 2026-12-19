import AdminDashboard from "./AdminDashboard";

// Intern dashboard: uses the same layout as the admin dashboard.
// The API still sends only the projects and tasks of this intern.
export default function InternDashboard() {
  return <AdminDashboard />;
}
