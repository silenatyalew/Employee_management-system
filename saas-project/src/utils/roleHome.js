// Each role has its own dashboard page.
export function getRoleHome(role) {
  if (role === "super_admin") return "/super-admin";
  if (role === "manager") return "/dashboard/manager";
  if (role === "employee") return "/dashboard/employee";
  if (role === "intern") return "/dashboard/intern";
  return "/dashboard/admin";
}
