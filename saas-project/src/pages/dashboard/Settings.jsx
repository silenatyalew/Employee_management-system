import { useCallback, useEffect, useRef, useState } from "react";
import api from "../../services/api";
import {
  Building2,
  Lock,
  Bell,
  Settings as SettingsIcon,
  Save,
  Camera,
  Mail,
  Phone,
  Globe,
  MapPin,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ShieldCheck,
  Sparkles,
  Languages,
  Clock,
  CalendarDays,
  Sun,
  Moon,
  ClipboardList,
  FolderKanban,
  CreditCard,
  Megaphone,
  Upload,
  Trash2,
  UserRound,
  BadgeCheck,
  Palette,
  FileText,
} from "lucide-react";

import DashboardLayout from "../../layouts/DashboardLayout";
import { useTheme } from "../../context/theme";
import { useLanguage } from "../../context/language";
import useSessionUser, { updateSessionUser } from "../../hooks/useSessionUser";

// The largest image we accept, in bytes. The backend has the same limit.
const IMAGE_MAX_BYTES = 400 * 1024;

function Field({ label, icon: Icon, value, onChange, placeholder, type = "text", required = false, autoComplete }) {
  const [showPassword, setShowPassword] = useState(false);
  const isPassword = type === "password";
  const inputType = isPassword && showPassword ? "text" : type;

  return (
    <div className="group">
      <label className="block text-sm font-medium text-slate-700 mb-2">
        {label}
      </label>

      <div className="relative">
        {Icon && (
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-blue-600 transition-colors">
            <Icon size={18} />
          </span>
        )}

        <input
          type={inputType}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          required={required}
          autoComplete={autoComplete}
          className={`w-full border border-slate-200 rounded-lg p-3 outline-none bg-white text-slate-800 transition-all duration-200 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/30 hover:border-slate-300 ${
            Icon ? "pl-10" : ""
          } ${isPassword ? "pr-11" : ""}`}
        />

        {isPassword && (
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            aria-label={showPassword ? "Hide password" : "Show password"}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 transition-colors"
          >
            {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        )}
      </div>
    </div>
  );
}

function Toggle({ icon: Icon, label, description, checked, onChange }) {
  return (
    <div className="flex items-center justify-between gap-4 py-4 px-2 border-b border-slate-100 last:border-b-0 rounded-lg transition-colors hover:bg-slate-50">
      <div className="flex items-start gap-3">
        {Icon && (
          <span
            className={`mt-0.5 w-9 h-9 shrink-0 rounded-lg flex items-center justify-center transition-colors ${
              checked
                ? "bg-blue-100 text-blue-700"
                : "bg-slate-100 text-slate-500"
            }`}
          >
            <Icon size={18} />
          </span>
        )}

        <div>
          <p className="font-medium text-slate-800">{label}</p>
          <p className="text-sm text-slate-500 mt-1">{description}</p>
        </div>
      </div>

      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={`w-12 h-6 shrink-0 rounded-full relative transition-colors duration-300 ${
          checked ? "bg-blue-600" : "bg-slate-300"
        }`}
      >
        <span
          className={`absolute top-1 w-4 h-4 bg-white rounded-full shadow transition-all duration-300 ${
            checked ? "left-7" : "left-1"
          }`}
        />
      </button>
    </div>
  );
}

function SelectField({ label, icon: Icon, value, onChange, options }) {
  return (
    <div>
      <label className="block text-sm font-medium text-slate-700 mb-2">
        {label}
      </label>

      <div className="relative">
        {Icon && (
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">
            <Icon size={18} />
          </span>
        )}

        <select
          value={value}
          onChange={onChange}
          className={`w-full border border-slate-200 rounded-lg p-3 pr-10 outline-none appearance-none bg-white text-slate-800 transition-all duration-200 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/30 hover:border-slate-300 ${
            Icon ? "pl-10" : ""
          }`}
        >
          {options.map((option) =>
            typeof option === "string" ? (
              <option key={option} value={option}>
                {option}
              </option>
            ) : (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            )
          )}
        </select>

        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none">
          ▾
        </span>
      </div>
    </div>
  );
}

function SaveButton({ saving, loading, icon: Icon, label, savingLabel }) {
  return (
    <button
      type="submit"
      disabled={saving || loading}
      className="group flex items-center gap-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white px-5 py-3 rounded-lg shadow-md shadow-blue-600/20 hover:shadow-lg hover:shadow-blue-600/30 transition-all duration-200 hover:-translate-y-0.5 disabled:opacity-60 disabled:translate-y-0 disabled:shadow-none"
    >
      {saving ? (
        <Loader2 size={18} className="animate-spin" />
      ) : (
        <Icon size={18} className="transition-transform duration-200 group-hover:scale-110" />
      )}
      {saving ? savingLabel : label}
    </button>
  );
}

const emptyNotifications = {
  email: true,
  task: true,
  project: true,
  subscription: false,
  system: true
};

const emptyPreferences = {
  language: "English",
  timezone: "Africa/Addis_Ababa",
  dateFormat: "DD/MM/YYYY",
  theme: "Light"
};

const tabIcons = {
  company: Building2,
  profile: UserRound,
  security: Lock,
  notifications: Bell,
  appearance: Palette
};

const tabKeys = {
  company: "settings.companyTab",
  profile: "settings.profileTab",
  security: "settings.securityTab",
  notifications: "settings.notificationsTab",
  appearance: "settings.appearanceTab"
};

const subtitleKeys = {
  company: "settings.companySubtitle",
  profile: "settings.profileSubtitle",
  security: "settings.securitySubtitle",
  notifications: "settings.notificationsSubtitle",
  appearance: "settings.appearanceSubtitle"
};

export default function Settings() {
  const { t, setLanguage } = useLanguage();
  const { theme, setTheme } = useTheme();
  const user = useSessionUser();

  const role = user?.role || "";
  const isAdmin = role === "company_admin";

  const [activeTab, setActiveTab] = useState(isAdmin ? "company" : "profile");
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);
  const messageTimerRef = useRef(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const logoInputRef = useRef(null);
  const avatarInputRef = useRef(null);

  const [company, setCompany] = useState({
    name: user?.companyName || "",
    description: "",
    email: "",
    phone: "",
    website: "",
    address: "",
    logo: user?.companyLogo || ""
  });

  const [profile, setProfile] = useState({
    fullName: user?.fullName || "",
    email: user?.email || "",
    phone: user?.phone || "",
    avatar: user?.avatar || "",
    role: user?.role || "",
    status: "active"
  });

  const [password, setPassword] = useState({
    current: "",
    newPassword: "",
    confirm: ""
  });

  const [notifications, setNotifications] = useState(emptyNotifications);
  const [preferences, setPreferences] = useState(emptyPreferences);

  // Show a message for three seconds.
  function showMessage(text, error = false) {
    setMessage(text);
    setIsError(error);

    if (messageTimerRef.current) clearTimeout(messageTimerRef.current);
    messageTimerRef.current = setTimeout(() => {
      setMessage("");
      setIsError(false);
    }, 3000);
  }

  // Load the company settings. Only the company admin can read them.
  const loadCompany = useCallback(async () => {
    if (!isAdmin) return;

    try {
      const result = await api.get("/company");
      const saved = result.company || {};

      setCompany({
        name: saved.companyName || "",
        description: saved.description || "",
        email: saved.email || "",
        phone: saved.phone || "",
        website: saved.website || "",
        address: saved.address || "",
        logo: saved.logo || ""
      });
    } catch (err) {
      showMessage(err.message || "Could not load the company settings.", true);
    }
  }, [isAdmin]);

  // Load the logged-in user's own profile and settings.
  const loadAccount = useCallback(async () => {
    try {
      const [profileResult, settingsResult] = await Promise.all([
        api.get("/auth/profile"),
        api.get("/settings")
      ]);

      const savedProfile = profileResult.profile || {};

      setProfile({
        fullName: savedProfile.fullName || "",
        email: savedProfile.email || "",
        phone: savedProfile.phone || "",
        avatar: savedProfile.avatar || "",
        role: savedProfile.role || role,
        status: savedProfile.status || "active"
      });

      const savedSettings = settingsResult.settings || {};

      setNotifications({
        ...emptyNotifications,
        ...(savedSettings.notifications || {})
      });

      const savedPreferences = {
        ...emptyPreferences,
        ...(savedSettings.preferences || {})
      };

      setPreferences({
        ...savedPreferences,
        theme: theme || savedPreferences.theme
      });
    } catch (err) {
      showMessage(err.message || "Could not load your settings.", true);
    } finally {
      setLoading(false);
    }
  }, [role, theme]);

  // Wait one turn, then load. This avoids a state update during the first render.
  useEffect(() => {
    const firstLoad = setTimeout(() => {
      loadCompany();
      loadAccount();
    }, 0);

    return () => clearTimeout(firstLoad);
  }, [loadCompany, loadAccount]);

  // Read the chosen company logo and keep it as a data URL.
  function handleLogoChange(event) {
    const file = event.target.files && event.target.files[0];

    if (!file) return;

    if (!file.type.startsWith("image/")) {
      showMessage(t("settings.logoWrongType"), true);
      event.target.value = "";
      return;
    }

    if (file.size > IMAGE_MAX_BYTES) {
      showMessage(t("settings.logoTooLarge"), true);
      event.target.value = "";
      return;
    }

    const reader = new FileReader();

    reader.onload = () => {
      setCompany((current) => ({ ...current, logo: String(reader.result) }));
    };

    reader.readAsDataURL(file);
    event.target.value = "";
  }

  // Read the chosen profile picture and keep it as a data URL.
  function handleAvatarChange(event) {
    const file = event.target.files && event.target.files[0];

    if (!file) return;

    if (!file.type.startsWith("image/")) {
      showMessage(t("settings.avatarWrongType"), true);
      event.target.value = "";
      return;
    }

    if (file.size > IMAGE_MAX_BYTES) {
      showMessage(t("settings.avatarTooLarge"), true);
      event.target.value = "";
      return;
    }

    const reader = new FileReader();

    reader.onload = () => {
      setProfile((current) => ({ ...current, avatar: String(reader.result) }));
    };

    reader.readAsDataURL(file);
    event.target.value = "";
  }

  // Save the Company Profile tab.
  async function saveCompany(e) {
    e.preventDefault();

    setSaving(true);

    try {
      const result = await api.patch("/company", {
        companyName: company.name,
        description: company.description,
        email: company.email,
        phone: company.phone,
        website: company.website,
        address: company.address,
        logo: company.logo
      });

      const saved = result.company || {};

      setCompany({
        name: saved.companyName || "",
        description: saved.description || "",
        email: saved.email || "",
        phone: saved.phone || "",
        website: saved.website || "",
        address: saved.address || "",
        logo: saved.logo || ""
      });

      // The Topbar and the Sidebar read the name and the logo from the login data.
      updateSessionUser({
        companyName: saved.companyName || company.name,
        companyLogo: saved.logo || ""
      });

      showMessage(t("settings.savedCompany"));
    } catch (err) {
      showMessage(err.message || "Could not save the company profile.", true);
    } finally {
      setSaving(false);
    }
  }

  // Save the Profile tab.
  async function saveProfile(e) {
    e.preventDefault();

    setSaving(true);

    try {
      const result = await api.patch("/auth/profile", {
        fullName: profile.fullName,
        email: profile.email,
        phone: profile.phone,
        avatar: profile.avatar
      });

      const saved = result.profile || {};

      setProfile((current) => ({
        ...current,
        fullName: saved.fullName || current.fullName,
        email: saved.email || current.email,
        phone: saved.phone || "",
        avatar: saved.avatar || "",
        role: saved.role || current.role,
        status: saved.status || current.status
      }));

      // The Topbar and the Sidebar read the name and the photo from the login data.
      updateSessionUser({
        fullName: saved.fullName || profile.fullName,
        email: saved.email || profile.email,
        phone: saved.phone || "",
        avatar: saved.avatar || ""
      });

      showMessage(t("settings.savedProfile"));
    } catch (err) {
      showMessage(err.message || "Could not save the profile.", true);
    } finally {
      setSaving(false);
    }
  }

  // Save the Notifications tab. Each user has their own switches.
  async function saveNotifications(e) {
    e.preventDefault();

    setSaving(true);

    try {
      await api.patch("/settings", { notifications });
      showMessage(t("settings.savedNotifications"));
    } catch (err) {
      showMessage(err.message || "Could not save the notifications.", true);
    } finally {
      setSaving(false);
    }
  }

  // Save the Appearance tab. The theme and the language change at once.
  async function saveAppearance(e) {
    e.preventDefault();

    setSaving(true);

    try {
      await api.patch("/settings", { preferences });

      setTheme(preferences.theme);
      setLanguage(preferences.language);

      showMessage(t("settings.savedPreferences"));
    } catch (err) {
      showMessage(err.message || "Could not save the preferences.", true);
    } finally {
      setSaving(false);
    }
  }

  async function changePassword(e) {
    e.preventDefault();

    if (password.newPassword !== password.confirm) {
      showMessage("New passwords do not match.", true);
      return;
    }

    if (password.newPassword.length < 8) {
      showMessage("Password must contain at least 8 characters.", true);
      return;
    }

    setSaving(true);

    try {
      await api.post("/auth/change-password", {
        currentPassword: password.current,
        newPassword: password.newPassword
      });

      showMessage(t("settings.passwordChanged"));
      setPassword({ current: "", newPassword: "", confirm: "" });
    } catch (err) {
      showMessage(err.message || "Could not change password.", true);
    } finally {
      setSaving(false);
    }
  }

  const tabs = isAdmin
    ? ["company", "profile", "security", "notifications", "appearance"]
    : ["profile", "security", "notifications", "appearance"];

  const ActiveIcon = tabIcons[activeTab];

  const initials = (profile.fullName || "?")
    .split(" ")
    .filter(Boolean)
    .map((word) => word[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const formDisabled = loading ? "opacity-60 pointer-events-none" : "";

  return (
    <DashboardLayout>
      <div className="space-y-6">

        {/* Header */}
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 p-6 text-white shadow-lg shadow-blue-600/20">
          <div className="absolute -top-10 -right-8 opacity-20">
            <SettingsIcon size={170} className="animate-spin [animation-duration:18s]" />
          </div>

          <div className="relative flex items-center gap-4">
            <span className="w-12 h-12 rounded-xl bg-white/15 backdrop-blur flex items-center justify-center ring-1 ring-white/30">
              <Sparkles size={24} />
            </span>

            <div>
              <h1 className="text-2xl font-bold">{t("settings.title")}</h1>
              <p className="text-blue-100 mt-1">{t("settings.subtitle")}</p>
            </div>
          </div>
        </div>

        {message && (
          <div
            role="status"
            className={`flex items-center gap-3 p-4 rounded-lg border animate-fade-up ${
              isError
                ? "bg-red-50 text-red-700 border-red-200"
                : "bg-emerald-50 text-emerald-700 border-emerald-200"
            }`}
          >
            {isError ? <AlertCircle size={20} /> : <CheckCircle2 size={20} />}
            <span className="text-sm font-medium">{message}</span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">

          {/* Sidebar Tabs */}
          <div className="bg-white rounded-xl border border-slate-200 p-3 h-fit lg:sticky lg:top-4 shadow-sm">
            <h3 className="flex items-center gap-2 font-semibold text-slate-800 p-3">
              <ShieldCheck size={18} className="text-blue-600" />
              {t("settings.menu")}
            </h3>

            {tabs.map((tab) => {
              const Icon = tabIcons[tab];
              const isActive = activeTab === tab;

              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setActiveTab(tab)}
                  className={`group relative w-full flex items-center gap-3 p-3 rounded-lg text-sm mb-1 transition-all duration-200 ${
                    isActive
                      ? "bg-blue-50 text-blue-700 font-semibold shadow-sm"
                      : "text-slate-600 hover:bg-slate-50 hover:translate-x-1"
                  }`}
                >
                  <span
                    className={`absolute left-0 top-1/2 -translate-y-1/2 w-1 rounded-full bg-blue-600 transition-all duration-300 ${
                      isActive ? "h-6 opacity-100" : "h-0 opacity-0"
                    }`}
                  />

                  <span
                    className={`flex items-center justify-center transition-transform duration-200 group-hover:scale-110 ${
                      isActive ? "text-blue-600" : "text-slate-400 group-hover:text-slate-600"
                    }`}
                  >
                    <Icon size={19} />
                  </span>

                  {t(tabKeys[tab])}
                </button>
              );
            })}
          </div>

          {/* Settings Content */}
          <div className="lg:col-span-3 bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
            <div
              key={activeTab}
              className={`animate-fade-up space-y-5 ${loading ? "opacity-60 pointer-events-none" : ""}`}
            >
              <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
                <span className="w-10 h-10 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                  <ActiveIcon size={20} />
                </span>

                <div>
                  <h2 className="text-xl font-bold text-slate-800">
                    {t(tabKeys[activeTab])}
                  </h2>
                  <p className="text-sm text-slate-500 mt-1">
                    {t(subtitleKeys[activeTab])}
                  </p>
                </div>
              </div>

              {/* Company Profile (company admin only) */}
              {activeTab === "company" && isAdmin && (
                <form onSubmit={saveCompany} className={`space-y-5 animate-fade-in ${formDisabled}`}>
                  <div className="flex items-center gap-4 py-3">
                    <div className="relative w-16 h-16 shrink-0">
                      {company.logo ? (
                        <img
                          src={company.logo}
                          alt={company.name || "Company logo"}
                          className="w-16 h-16 rounded-xl object-cover bg-white ring-1 ring-slate-200 shadow-md"
                        />
                      ) : (
                        <div className="w-16 h-16 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-xl flex items-center justify-center text-white shadow-md shadow-blue-600/30">
                          <Building2 size={30} />
                        </div>
                      )}

                      <span className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-white text-blue-600 flex items-center justify-center shadow ring-1 ring-slate-200">
                        <Camera size={13} />
                      </span>
                    </div>

                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-3">
                        <button
                          type="button"
                          onClick={() => logoInputRef.current && logoInputRef.current.click()}
                          className="flex items-center gap-2 text-blue-600 text-sm font-medium hover:text-blue-700 transition-colors"
                        >
                          <Upload size={16} />
                          {company.logo ? t("settings.changeLogo") : t("settings.uploadLogo")}
                        </button>

                        {company.logo && (
                          <button
                            type="button"
                            onClick={() => setCompany({ ...company, logo: "" })}
                            className="flex items-center gap-1 text-red-600 text-sm hover:text-red-700 transition-colors"
                          >
                            <Trash2 size={15} />
                            {t("settings.removeLogo")}
                          </button>
                        )}
                      </div>

                      <p className="text-xs text-slate-500">{t("settings.logoHelp")}</p>
                    </div>

                    <input
                      ref={logoInputRef}
                      type="file"
                      accept="image/png,image/jpeg"
                      onChange={handleLogoChange}
                      className="hidden"
                    />
                  </div>

                  <Field
                    label={t("settings.companyName")}
                    icon={Building2}
                    value={company.name}
                    onChange={(e) => setCompany({ ...company, name: e.target.value })}
                    required
                  />

                  <div className="group">
                    <label className="block text-sm font-medium text-slate-700 mb-2">
                      {t("settings.description")}
                    </label>

                    <div className="relative">
                      <span className="absolute left-3 top-3 text-slate-400 group-focus-within:text-blue-600 transition-colors">
                        <FileText size={18} />
                      </span>

                      <textarea
                        value={company.description}
                        onChange={(e) => setCompany({ ...company, description: e.target.value })}
                        rows={4}
                        maxLength={200}
                        placeholder={t("settings.descriptionPlaceholder")}
                        className="w-full border border-slate-200 rounded-lg p-3 pl-10 outline-none bg-white text-slate-800 transition-all duration-200 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/30 hover:border-slate-300 resize-y"
                      />
                    </div>
                  </div>

                  <Field
                    label={t("settings.companyEmail")}
                    type="email"
                    icon={Mail}
                    value={company.email}
                    onChange={(e) => setCompany({ ...company, email: e.target.value })}
                  />

                  <Field
                    label={t("settings.phone")}
                    icon={Phone}
                    value={company.phone}
                    onChange={(e) => setCompany({ ...company, phone: e.target.value })}
                  />

                  <Field
                    label={t("settings.website")}
                    icon={Globe}
                    value={company.website}
                    onChange={(e) => setCompany({ ...company, website: e.target.value })}
                  />

                  <Field
                    label={t("settings.address")}
                    icon={MapPin}
                    value={company.address}
                    onChange={(e) => setCompany({ ...company, address: e.target.value })}
                  />

                  <SaveButton
                    saving={saving}
                    loading={loading}
                    icon={Save}
                    label={t("settings.saveCompany")}
                    savingLabel={t("settings.saving")}
                  />
                </form>
              )}

              {/* Profile */}
              {activeTab === "profile" && (
                <div className={`space-y-5 animate-fade-in ${formDisabled}`}>
                  <div className="flex flex-wrap items-center gap-4 p-4 rounded-lg bg-slate-50 border border-slate-100">
                    <div className="relative w-20 h-20 shrink-0">
                      {profile.avatar ? (
                        <img
                          src={profile.avatar}
                          alt={profile.fullName || "Profile photo"}
                          className="w-20 h-20 rounded-full object-cover ring-2 ring-blue-100 shadow-md"
                        />
                      ) : (
                        <div className="w-20 h-20 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 text-white flex items-center justify-center text-2xl font-bold shadow-md shadow-blue-600/30 ring-4 ring-blue-50">
                          {initials}
                        </div>
                      )}

                      <span className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-white text-blue-600 flex items-center justify-center shadow ring-1 ring-slate-200">
                        <Camera size={14} />
                      </span>
                    </div>

                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-3">
                        <button
                          type="button"
                          onClick={() => avatarInputRef.current && avatarInputRef.current.click()}
                          className="flex items-center gap-2 text-blue-600 text-sm font-medium hover:text-blue-700 transition-colors"
                        >
                          <Upload size={16} />
                          {profile.avatar ? t("settings.changePhoto") : t("settings.uploadPhoto")}
                        </button>

                        {profile.avatar && (
                          <button
                            type="button"
                            onClick={() => setProfile({ ...profile, avatar: "" })}
                            className="flex items-center gap-1 text-red-600 text-sm hover:text-red-700 transition-colors"
                          >
                            <Trash2 size={15} />
                            {t("settings.removePhoto")}
                          </button>
                        )}
                      </div>

                      <p className="text-xs text-slate-500">{t("settings.photoHelp")}</p>
                    </div>

                    <input
                      ref={avatarInputRef}
                      type="file"
                      accept="image/png,image/jpeg"
                      onChange={handleAvatarChange}
                      className="hidden"
                    />
                  </div>

                  <form onSubmit={saveProfile} className="space-y-5">
                    <Field
                      label={t("settings.fullName")}
                      icon={UserRound}
                      value={profile.fullName}
                      onChange={(e) => setProfile({ ...profile, fullName: e.target.value })}
                      required
                      autoComplete="name"
                    />

                    <Field
                      label={t("settings.emailAddress")}
                      type="email"
                      icon={Mail}
                      value={profile.email}
                      onChange={(e) => setProfile({ ...profile, email: e.target.value })}
                      required
                      autoComplete="email"
                    />

                    <Field
                      label={t("settings.phone")}
                      icon={Phone}
                      value={profile.phone}
                      onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                      placeholder="+251 ..."
                      autoComplete="tel"
                    />

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                      <div className="flex items-center justify-between gap-3 p-3 rounded-lg border border-slate-200 bg-white">
                        <span className="flex items-center gap-2 text-sm text-slate-500">
                          <BadgeCheck size={17} className="text-blue-600" />
                          {t("settings.role")}
                        </span>
                        <span className="text-sm font-semibold text-slate-800">
                          {profile.role ? t(`role.${profile.role}`) : "—"}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-3 p-3 rounded-lg border border-slate-200 bg-white">
                        <span className="flex items-center gap-2 text-sm text-slate-500">
                          <ShieldCheck size={17} className="text-emerald-600" />
                          {t("settings.status")}
                        </span>
                        <span
                          className={`text-xs font-semibold px-2.5 py-1 rounded-full ${
                            profile.status === "active"
                              ? "bg-emerald-100 text-emerald-700"
                              : "bg-red-100 text-red-700"
                          }`}
                        >
                          {profile.status === "active"
                            ? t("settings.active")
                            : t("settings.inactive")}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      <SaveButton
                        saving={saving}
                        loading={loading}
                        icon={Save}
                        label={t("settings.saveProfile")}
                        savingLabel={t("settings.saving")}
                      />

                      <button
                        type="button"
                        onClick={() => setActiveTab("security")}
                        className="flex items-center gap-2 px-4 py-3 rounded-lg border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
                      >
                        <Lock size={16} />
                        {t("settings.changePassword")}
                      </button>
                    </div>
                  </form>
                </div>
              )}

              {/* Security */}
              {activeTab === "security" && (
                <form onSubmit={changePassword} className={`space-y-5 animate-fade-in ${formDisabled}`}>
                  <div className="flex items-center gap-3 p-3 rounded-lg bg-amber-50 text-amber-800 text-sm">
                    <ShieldCheck size={18} className="shrink-0" />
                    {t("settings.passwordHint")}
                  </div>

                  <Field
                    label={t("settings.currentPassword")}
                    type="password"
                    icon={Lock}
                    value={password.current}
                    onChange={(e) => setPassword({ ...password, current: e.target.value })}
                    autoComplete="current-password"
                    required
                  />

                  <Field
                    label={t("settings.newPassword")}
                    type="password"
                    icon={Lock}
                    value={password.newPassword}
                    onChange={(e) => setPassword({ ...password, newPassword: e.target.value })}
                    autoComplete="new-password"
                    required
                  />

                  <Field
                    label={t("settings.confirmPassword")}
                    type="password"
                    icon={Lock}
                    value={password.confirm}
                    onChange={(e) => setPassword({ ...password, confirm: e.target.value })}
                    autoComplete="new-password"
                    required
                  />

                  <SaveButton
                    saving={saving}
                    icon={Lock}
                    label={t("settings.changePassword")}
                    savingLabel={t("settings.saving")}
                  />
                </form>
              )}

              {/* Notifications (own account) */}
              {activeTab === "notifications" && (
                <form onSubmit={saveNotifications} className={`animate-fade-in ${formDisabled}`}>
                  <div>
                    <Toggle
                      icon={Mail}
                      label={t("settings.emailNotifications")}
                      description={t("settings.emailNotificationsDesc")}
                      checked={notifications.email}
                      onChange={(value) => setNotifications({ ...notifications, email: value })}
                    />

                    <Toggle
                      icon={ClipboardList}
                      label={t("settings.taskNotifications")}
                      description={t("settings.taskNotificationsDesc")}
                      checked={notifications.task}
                      onChange={(value) => setNotifications({ ...notifications, task: value })}
                    />

                    <Toggle
                      icon={FolderKanban}
                      label={t("settings.projectNotifications")}
                      description={t("settings.projectNotificationsDesc")}
                      checked={notifications.project}
                      onChange={(value) => setNotifications({ ...notifications, project: value })}
                    />

                    <Toggle
                      icon={CreditCard}
                      label={t("settings.subscriptionNotifications")}
                      description={t("settings.subscriptionNotificationsDesc")}
                      checked={notifications.subscription}
                      onChange={(value) => setNotifications({ ...notifications, subscription: value })}
                    />

                    <Toggle
                      icon={Megaphone}
                      label={t("settings.systemNotifications")}
                      description={t("settings.systemNotificationsDesc")}
                      checked={notifications.system}
                      onChange={(value) => setNotifications({ ...notifications, system: value })}
                    />
                  </div>

                  <div className="mt-5">
                    <SaveButton
                      saving={saving}
                      loading={loading}
                      icon={Save}
                      label={t("settings.saveNotifications")}
                      savingLabel={t("settings.saving")}
                    />
                  </div>
                </form>
              )}

              {/* Appearance */}
              {activeTab === "appearance" && (
                <form onSubmit={saveAppearance} className={`space-y-5 animate-fade-in ${formDisabled}`}>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">
                      {t("settings.theme")}
                    </label>

                    <div className="grid grid-cols-2 gap-3">
                      {[
                        { value: "Light", icon: Sun, label: t("settings.lightMode"), desc: t("settings.lightModeDesc") },
                        { value: "Dark", icon: Moon, label: t("settings.darkMode"), desc: t("settings.darkModeDesc") }
                      ].map((option) => {
                        const Icon = option.icon;
                        const selected = preferences.theme === option.value;

                        return (
                          <button
                            key={option.value}
                            type="button"
                            onClick={() => setPreferences({ ...preferences, theme: option.value })}
                            className={`flex items-start gap-3 p-4 rounded-lg border text-left transition-all duration-200 ${
                              selected
                                ? "border-blue-500 bg-blue-50 ring-2 ring-blue-500/20"
                                : "border-slate-200 hover:border-slate-300 hover:bg-slate-50"
                            }`}
                          >
                            <span
                              className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                                selected
                                  ? "bg-blue-600 text-white"
                                  : "bg-slate-100 text-slate-500"
                              }`}
                            >
                              <Icon size={18} />
                            </span>
                            <span>
                              <span className="block text-sm font-semibold text-slate-800">
                                {option.label}
                              </span>
                              <span className="block text-xs text-slate-500 mt-1">
                                {option.desc}
                              </span>
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <SelectField
                    label={t("settings.language")}
                    icon={Languages}
                    value={preferences.language}
                    onChange={(e) => setPreferences({ ...preferences, language: e.target.value })}
                    options={["English", "Amharic"]}
                  />

                  <SelectField
                    label={t("settings.timezone")}
                    icon={Clock}
                    value={preferences.timezone}
                    onChange={(e) => setPreferences({ ...preferences, timezone: e.target.value })}
                    options={[
                      { value: "Africa/Addis_Ababa", label: "Africa/Addis Ababa (UTC+3)" },
                      { value: "UTC", label: "UTC" },
                      { value: "Europe/London", label: "Europe/London" },
                      { value: "America/New_York", label: "America/New York" }
                    ]}
                  />

                  <SelectField
                    label={t("settings.dateFormat")}
                    icon={CalendarDays}
                    value={preferences.dateFormat}
                    onChange={(e) => setPreferences({ ...preferences, dateFormat: e.target.value })}
                    options={["DD/MM/YYYY", "MM/DD/YYYY", "YYYY-MM-DD"]}
                  />

                  <SaveButton
                    saving={saving}
                    loading={loading}
                    icon={Save}
                    label={t("settings.savePreferences")}
                    savingLabel={t("settings.saving")}
                  />
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
