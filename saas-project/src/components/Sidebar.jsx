import {
  LayoutDashboard,
  FolderKanban,
  Users,
  CheckSquare,
  Settings,
  HelpCircle,
  LogOut,
  Layers,
  ShieldCheck,
} from "lucide-react";

import { NavLink, useNavigate } from "react-router-dom";
import { useLanguage } from "../context/language";
import useSessionUser from "../hooks/useSessionUser";
import { getRoleHome } from "../utils/roleHome";

// The same role rules are repeated in App.jsx and in the backend API.
const STAFF_ROLES = ["company_admin", "manager", "employee", "intern"];

// Links in the MAIN MENU. They open a page for every staff role.
const menuItems = [
  { key: "nav.dashboard", icon: LayoutDashboard, path: "/dashboard", roles: STAFF_ROLES },
  { key: "nav.projects", icon: FolderKanban, path: "/projects", roles: STAFF_ROLES },
  { key: "nav.employees", icon: Users, path: "/employees", roles: STAFF_ROLES },
  { key: "nav.tasks", icon: CheckSquare, path: "/tasks", roles: STAFF_ROLES },
  { key: "nav.settings", icon: Settings, path: "/settings", roles: STAFF_ROLES },
  {
    key: "nav.superAdmin",
    icon: ShieldCheck,
    path: "/super-admin",
    roles: ["super_admin"],
  },
];

const linkClass = ({ isActive }) =>
  `group w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-sm transition-all duration-200 ${
    isActive
      ? "bg-blue-600 text-white shadow-sm shadow-blue-900/40"
      : "text-slate-400 hover:bg-slate-800/70 hover:text-white hover:translate-x-0.5"
  }`;

export default function Sidebar({ onNavigate }) {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const user = useSessionUser();

  const role = user?.role || "company_admin";
  const companyLogo = user?.companyLogo || "";
  const companyName = user?.companyName || "SaaSPro";
  const homePath = getRoleHome(role);

  const visibleItems = menuItems
    .filter((item) => item.roles.includes(role))
    .map((item) => ({
      ...item,
      // The Dashboard link opens the dashboard page of the current role.
      path: item.key === "nav.dashboard" ? homePath : item.path,
    }));

  const canSeeHelp = [...STAFF_ROLES, "super_admin"].includes(role);

  const handleLogout = () => {
    sessionStorage.clear();
    navigate("/", { replace: true });
    window.location.reload();
  };

  return (
    <aside className="w-56 h-screen bg-slate-950 text-white flex flex-col border-r border-slate-800">

      {/* Company header */}
      <div className="px-4 py-3 flex items-center gap-2 border-b border-slate-800 shrink-0">
        {companyLogo ? (
          <img
            src={companyLogo}
            alt={companyName}
            className="w-8 h-8 rounded-md object-cover bg-white ring-1 ring-slate-700"
          />
        ) : (
          <div className="bg-blue-600 p-1.5 rounded-md">
            <Layers size={18} />
          </div>
        )}
        <span className="text-base font-bold tracking-tight truncate">
          {companyName}
        </span>
      </div>

      {/* MAIN MENU */}
      <div className="flex-1 min-h-0 overflow-y-auto sidebar-scroll px-2 py-3">
        <p className="text-[10px] font-semibold tracking-wider text-slate-500 uppercase mb-2 px-2">
          {t("nav.mainMenu")}
        </p>

        <nav className="space-y-0.5">
          {visibleItems.map((item) => {
            const Icon = item.icon;

            return (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.path === "/"}
                onClick={onNavigate}
                className={linkClass}
              >
                <Icon size={17} className="shrink-0 transition-transform duration-200 group-hover:scale-110" />
                <span>{t(item.key)}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>

      {/* Bottom links: Help Center and Logout stay at the bottom. */}
      <div className="px-2 py-3 border-t border-slate-800 shrink-0 space-y-0.5">
        {canSeeHelp && (
          <NavLink
            to="/help-center"
            onClick={onNavigate}
            className={linkClass}
          >
            <HelpCircle size={17} className="shrink-0 transition-transform duration-200 group-hover:scale-110" />
            <span>{t("nav.help")}</span>
          </NavLink>
        )}

        <button
          type="button"
          onClick={handleLogout}
          className="group w-full flex items-center gap-2.5 text-slate-400 hover:text-red-400 hover:bg-slate-800/70 px-3 py-2 rounded-md text-sm transition-all duration-200"
        >
          <LogOut size={17} className="shrink-0 transition-transform duration-200 group-hover:scale-110" />
          <span>{t("nav.logout")}</span>
        </button>
      </div>
    </aside>
  );
}
