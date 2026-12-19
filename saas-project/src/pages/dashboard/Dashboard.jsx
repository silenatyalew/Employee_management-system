import { Navigate } from "react-router-dom";
import useSessionUser from "../../hooks/useSessionUser";
import { getRoleHome } from "../../utils/roleHome";

// /dashboard sends each role to its own dashboard page.
export default function Dashboard() {
  const user = useSessionUser();

  return <Navigate to={getRoleHome(user?.role)} replace />;
}
