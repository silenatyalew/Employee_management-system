import { useEffect, useState, useRef } from "react";
import {
  Bell,
  Search,
  Menu,
  Check,
  Trash2,
  LogOut,
  User,
  ChevronDown,
  Sun,
  Moon,
  Languages,
  Building2,
  Settings,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import api from "../services/api";
import { useSearch } from "../context/SearchContext";
import { useTheme } from "../context/theme";
import { useLanguage } from "../context/language";
import useSessionUser from "../hooks/useSessionUser";

export default function Topbar({ onMenuClick }) {
  const navigate = useNavigate();
  const { searchQuery, setSearchQuery } = useSearch();
  const { theme, toggleTheme } = useTheme();
  const { language, setLanguage, t } = useLanguage();
  const user = useSessionUser();

  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [error, setError] = useState("");

  const notifRef = useRef(null);
  const profileRef = useRef(null);

  const fullName = user?.fullName || "Admin User";
  const email = user?.email || "";
  const avatar = user?.avatar || "";
  const companyName = user?.companyName || "Company";
  const companyLogo = user?.companyLogo || "";
  const role = user?.role || "company_admin";

  const roleLabel = t(`role.${role}`);

  const initials = fullName
    .split(" ")
    .map((word) => word[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  // Close dropdowns when clicking outside
  useEffect(() => {
    function handleClickOutside(e) {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setShowNotifications(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setShowProfile(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const loadNotifications = async () => {
    try {
      const data = await api.get("/notifications");
      setNotifications(data.notifications || []);
      setUnreadCount(data.unreadCount || 0);
      setError("");
    } catch (err) {
      setError(err.message || "Could not load notifications.");
    }
  };

  useEffect(() => {
    // Wait one turn, then load. This avoids a state update during the first render.
    const firstLoad = setTimeout(loadNotifications, 0);
    const interval = setInterval(loadNotifications, 30000);

    return () => {
      clearTimeout(firstLoad);
      clearInterval(interval);
    };
  }, []);

  const handleMarkAllRead = async () => {
    try {
      await api.patch("/notifications/read-all");
      await loadNotifications();
    } catch (err) {
      setError(err.message || "Could not update notifications.");
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.delete(`/notifications/${id}`);
      await loadNotifications();
    } catch (err) {
      setError(err.message || "Could not delete notification.");
    }
  };

  const handleMarkRead = async (id) => {
    try {
      await api.patch(`/notifications/${id}/read`);
      await loadNotifications();
    } catch (err) {
      setError(err.message || "Could not update notification.");
    }
  };

  const handleLogout = () => {
    sessionStorage.clear();
    navigate("/", { replace: true });
    window.location.reload();
  };

  return (
    <header className="h-14 bg-white/90 backdrop-blur border-b border-slate-200 px-4 flex items-center justify-between sticky top-0 z-20">

      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onMenuClick}
          className="text-slate-600 lg:hidden"
        >
          <Menu size={20} />
        </button>

        {/* Global Search — feeds into the active page */}
        <div className="hidden sm:flex items-center bg-slate-100 px-3 py-1.5 rounded-md focus-within:ring-2 focus-within:ring-blue-200 transition">
          <Search size={15} className="text-slate-400 shrink-0" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t("topbar.search")}
            className="bg-transparent outline-none px-2 text-sm w-56 placeholder:text-slate-400"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              aria-label={t("topbar.clearSearch")}
              className="text-slate-400 hover:text-slate-600 ml-1"
            >
              ✕
            </button>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-3">

        {/* Language */}
        <button
          type="button"
          onClick={() => setLanguage(language === "Amharic" ? "English" : "Amharic")}
          title={t("topbar.language")}
          aria-label={t("topbar.language")}
          className="flex items-center gap-1 text-slate-600 hover:text-blue-600 hover:bg-slate-100 rounded-md px-2 py-1.5 text-xs font-semibold transition-colors"
        >
          <Languages size={17} />
          {language === "Amharic" ? "አማ" : "EN"}
        </button>

        {/* Theme */}
        <button
          type="button"
          onClick={toggleTheme}
          title={theme === "Dark" ? t("topbar.lightMode") : t("topbar.darkMode")}
          aria-label={theme === "Dark" ? t("topbar.lightMode") : t("topbar.darkMode")}
          className="text-slate-600 hover:text-blue-600 hover:bg-slate-100 rounded-md p-1.5 transition-colors"
        >
          {theme === "Dark" ? <Sun size={18} /> : <Moon size={18} />}
        </button>

        {/* Notifications */}
        <div className="relative" ref={notifRef}>
          <button
            type="button"
            onClick={() => {
              setShowNotifications(!showNotifications);
              setShowProfile(false);
            }}
            className="relative text-slate-600 hover:text-blue-600 transition-colors"
            aria-label={t("nav.notifications")}
          >
            <Bell size={19} />
            {unreadCount > 0 && (
              <span className="absolute -top-1.5 -right-1.5 bg-red-500 text-white text-[10px] min-w-4 h-4 px-1 rounded-full flex items-center justify-center animate-pop">
                {unreadCount > 99 ? "99+" : unreadCount}
              </span>
            )}
          </button>

          {showNotifications && (
            <div className="absolute right-0 top-10 w-80 sm:w-96 bg-white border border-slate-200 rounded-lg shadow-xl z-50 animate-fade-up">

              <div className="p-4 border-b border-slate-200 flex justify-between items-center">
                <div>
                  <h3 className="font-bold text-slate-800">{t("nav.notifications")}</h3>
                  <p className="text-xs text-slate-500">{unreadCount} {t("topbar.unread")}</p>
                </div>
                <button
                  type="button"
                  onClick={handleMarkAllRead}
                  disabled={unreadCount === 0}
                  className="text-xs text-blue-600 hover:underline disabled:text-slate-400"
                >
                  {t("topbar.markAllRead")}
                </button>
              </div>

              {error && (
                <p className="p-3 text-sm text-red-600">{error}</p>
              )}

              <div className="max-h-96 overflow-y-auto">
                {notifications.length === 0 ? (
                  <p className="p-6 text-center text-sm text-slate-500">
                    {t("topbar.noNotifications")}
                  </p>
                ) : (
                  notifications.map((notification) => (
                    <div
                      key={notification._id}
                      className={`p-4 border-b border-slate-100 transition-colors ${
                        !notification.isRead ? "bg-blue-50" : ""
                      }`}
                    >
                      <div className="flex justify-between gap-2">
                        <div>
                          <h4 className="text-sm font-semibold text-slate-800">
                            {notification.title}
                          </h4>
                          <p className="text-sm text-slate-600 mt-1">
                            {notification.message}
                          </p>
                          <p className="text-xs text-slate-400 mt-2">
                            {new Date(notification.createdAt).toLocaleString()}
                          </p>
                        </div>

                        <div className="flex items-start gap-2">
                          {!notification.isRead && (
                            <button
                              type="button"
                              title={t("topbar.markRead")}
                              onClick={() => handleMarkRead(notification._id)}
                              className="text-blue-600 hover:text-blue-800"
                            >
                              <Check size={17} />
                            </button>
                          )}
                          <button
                            type="button"
                            title={t("topbar.deleteNotification")}
                            onClick={() => handleDelete(notification._id)}
                            className="text-red-500 hover:text-red-700"
                          >
                            <Trash2 size={17} />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <Link
                to="/notifications"
                onClick={() => setShowNotifications(false)}
                className="block p-3 text-center text-xs font-semibold text-blue-600 hover:bg-slate-50 border-t border-slate-200 transition-colors"
              >
                {t("topbar.viewAll")}
              </Link>
            </div>
          )}
        </div>

        {/* Profile */}
        <div className="relative" ref={profileRef}>
          <button
            type="button"
            onClick={() => {
              setShowProfile(!showProfile);
              setShowNotifications(false);
            }}
            className="flex items-center gap-2 hover:bg-slate-50 rounded-md px-1.5 py-1 transition"
          >
            <div className="w-8 h-8 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold text-xs shrink-0 overflow-hidden">
              {avatar ? (
                <img src={avatar} alt={fullName} className="w-full h-full object-cover" />
              ) : (
                initials || "AD"
              )}
            </div>
            <div className="hidden sm:block text-left">
              <p className="text-xs font-semibold text-slate-800 leading-tight">
                {fullName}
              </p>
              <p className="text-[11px] text-slate-500">
                {companyName}
              </p>
            </div>
            <ChevronDown size={14} className="hidden sm:block text-slate-400" />
          </button>

          {showProfile && (
            <div className="absolute right-0 top-12 w-72 bg-white border border-slate-200 rounded-lg shadow-xl z-50 animate-fade-up">

              {/* Company */}
              <div className="p-3 border-b border-slate-100 flex items-center gap-3">
                {companyLogo ? (
                  <img
                    src={companyLogo}
                    alt={companyName}
                    className="w-9 h-9 rounded-lg object-cover ring-1 ring-slate-200"
                  />
                ) : (
                  <div className="w-9 h-9 rounded-lg bg-slate-100 text-slate-500 flex items-center justify-center">
                    <Building2 size={18} />
                  </div>
                )}
                <div className="min-w-0">
                  <p className="text-xs text-slate-500">{t("topbar.company")}</p>
                  <p className="text-sm font-semibold text-slate-800 truncate">
                    {companyName}
                  </p>
                </div>
              </div>

              {/* Profile header */}
              <div className="p-4 border-b border-slate-100 flex items-center gap-3">
                <div className="w-12 h-12 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold overflow-hidden shrink-0">
                  {avatar ? (
                    <img src={avatar} alt={fullName} className="w-full h-full object-cover" />
                  ) : (
                    initials || "AD"
                  )}
                </div>
                <div>
                  <p className="font-semibold text-slate-800">{fullName}</p>
                  <p className="text-xs text-slate-500">{email}</p>
                  <span className="inline-block mt-1 text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full">
                    {roleLabel}
                  </span>
                </div>
              </div>

              {/* Menu items */}
              <div className="p-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowProfile(false);
                    navigate("/profile");
                  }}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-slate-700 hover:bg-slate-50 transition-colors"
                >
                  <User size={17} className="text-slate-500" />
                  {t("topbar.myProfile")}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowProfile(false);
                    navigate("/settings");
                  }}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-slate-700 hover:bg-slate-50 transition-colors"
                >
                  <Settings size={17} className="text-slate-500" />
                  {t("nav.settings")}
                </button>

                <div className="border-t border-slate-100 my-1" />

                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-red-600 hover:bg-red-50 transition-colors"
                >
                  <LogOut size={17} />
                  {t("nav.logout")}
                </button>
              </div>
            </div>
          )}
        </div>

      </div>
    </header>
  );
}
