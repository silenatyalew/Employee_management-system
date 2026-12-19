import { Navigate, Outlet } from "react-router-dom";
import { getRoleHome } from "../utils/roleHome";

export default function ProtectedRoute({ allowedRoles }) {
  const token = sessionStorage.getItem("token");

  let user;

  try {
    user = JSON.parse(sessionStorage.getItem("user") || "null");
  } catch {
    user = null;
  }

  if (!token || !user) {
    return <Navigate to="/login" replace />;
  }

  // Force a password change before any other page.
  if (user.mustChangePassword && window.location.pathname !== "/change-password") {
    return <Navigate to="/change-password" replace />;
  }

  // A wrong URL sends the user to the dashboard of their own role.
  if (!allowedRoles.includes(user.role)) {
    return <Navigate to={getRoleHome(user.role)} replace />;
  }

  return <Outlet />;
}
