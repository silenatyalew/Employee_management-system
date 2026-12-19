import { useCallback, useEffect, useRef, useState } from "react";
import {
  User,
  Mail,
  Phone,
  Camera,
  Upload,
  Trash2,
  Save,
  Lock,
  Eye,
  EyeOff,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Building2,
  BadgeCheck,
  Sparkles,
} from "lucide-react";

import DashboardLayout from "../../layouts/DashboardLayout";
import api from "../../services/api";
import { useLanguage } from "../../context/language";
import { updateSessionUser, readSessionUser } from "../../hooks/useSessionUser";

// The largest photo we accept, in bytes. The backend has the same limit.
const AVATAR_MAX_BYTES = 400 * 1024;

function Field({
  label,
  icon: Icon,
  value,
  onChange,
  type = "text",
  placeholder,
  autoComplete,
}) {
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

export default function Profile() {
  const { t } = useLanguage();

  const [profile, setProfile] = useState(() => {
    const saved = readSessionUser();

    return {
      fullName: saved?.fullName || "",
      email: saved?.email || "",
      phone: saved?.phone || "",
      avatar: saved?.avatar || "",
      role: saved?.role || "",
      companyName: saved?.companyName || "",
    };
  });

  const [password, setPassword] = useState({
    current: "",
    newPassword: "",
    confirm: "",
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);

  const avatarInputRef = useRef(null);

  const messageTimerRef = useRef(null);

  // Show a message for four seconds.
  function showMessage(text, error = false) {
    setMessage(text);
    setIsError(error);

    if (messageTimerRef.current) clearTimeout(messageTimerRef.current);
    messageTimerRef.current = setTimeout(() => {
      setMessage("");
      setIsError(false);
    }, 4000);
  }

  // Load the newest profile from the API.
  const loadProfile = useCallback(async () => {
    try {
      const result = await api.get("/auth/profile");
      const saved = result.profile || {};

      setProfile((current) => ({
        ...current,
        fullName: saved.fullName || "",
        email: saved.email || "",
        phone: saved.phone || "",
        avatar: saved.avatar || "",
        role: saved.role || current.role,
      }));
    } catch (err) {
      showMessage(err.message || t("profile.loadFailed"), true);
    } finally {
      setLoading(false);
    }
  }, [t]);

  // Wait one turn, then load. This avoids a state update during the first render.
  useEffect(() => {
    const firstLoad = setTimeout(() => loadProfile(), 0);

    return () => clearTimeout(firstLoad);
  }, [loadProfile]);

  // Read the chosen photo and keep it as a data URL.
  function handleAvatarChange(event) {
    const file = event.target.files && event.target.files[0];

    if (!file) return;

    if (!file.type.startsWith("image/")) {
      showMessage(t("profile.avatarWrongType"), true);
      event.target.value = "";
      return;
    }

    if (file.size > AVATAR_MAX_BYTES) {
      showMessage(t("profile.avatarTooLarge"), true);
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

  async function saveProfile(e) {
    e.preventDefault();

    setSaving(true);

    try {
      const result = await api.patch("/auth/profile", {
        fullName: profile.fullName,
        email: profile.email,
        phone: profile.phone,
        avatar: profile.avatar,
      });

      const saved = result.profile || {};

      setProfile((current) => ({
        ...current,
        fullName: saved.fullName || current.fullName,
        email: saved.email || current.email,
        phone: saved.phone || "",
        avatar: saved.avatar || "",
      }));

      // The Topbar and the Sidebar read the name and the photo from the login data.
      updateSessionUser({
        fullName: saved.fullName || profile.fullName,
        email: saved.email || profile.email,
        phone: saved.phone || "",
        avatar: saved.avatar || "",
      });

      showMessage(t("profile.saved"));
    } catch (err) {
      showMessage(err.message || t("profile.loadFailed"), true);
    } finally {
      setSaving(false);
    }
  }

  async function changePassword(e) {
    e.preventDefault();

    if (password.newPassword !== password.confirm) {
      showMessage(t("profile.passwordMismatch"), true);
      return;
    }

    if (password.newPassword.length < 8) {
      showMessage(t("profile.passwordShort"), true);
      return;
    }

    setSavingPassword(true);

    try {
      await api.post("/auth/change-password", {
        currentPassword: password.current,
        newPassword: password.newPassword,
      });

      setPassword({ current: "", newPassword: "", confirm: "" });
      showMessage(t("profile.passwordChanged"));
    } catch (err) {
      showMessage(err.message || t("profile.loadFailed"), true);
    } finally {
      setSavingPassword(false);
    }
  }

  const initials = (profile.fullName || "?")
    .split(" ")
    .filter(Boolean)
    .map((word) => word[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <DashboardLayout>
      <div className="space-y-6 max-w-5xl">

        {/* Header */}
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 p-6 text-white shadow-lg shadow-blue-600/20 animate-fade-up">
          <div className="absolute -top-10 -right-8 opacity-20">
            <Sparkles size={160} />
          </div>

          <div className="relative flex flex-wrap items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-white/15 backdrop-blur ring-1 ring-white/40 flex items-center justify-center overflow-hidden text-xl font-bold">
              {profile.avatar ? (
                <img
                  src={profile.avatar}
                  alt={profile.fullName}
                  className="w-full h-full object-cover"
                />
              ) : (
                initials
              )}
            </div>

            <div>
              <h1 className="text-2xl font-bold">{t("profile.title")}</h1>
              <p className="text-blue-100 mt-1">{t("profile.subtitle")}</p>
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

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

          {/* Profile form */}
          <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
            <div className="flex items-center gap-3 pb-4 border-b border-slate-100 mb-5">
              <span className="w-10 h-10 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                <User size={20} />
              </span>

              <div>
                <h2 className="text-lg font-bold text-slate-800">
                  {t("profile.personalInfo")}
                </h2>
                <p className="text-sm text-slate-500">
                  {t("profile.personalInfoDesc")}
                </p>
              </div>
            </div>

            <form
              onSubmit={saveProfile}
              className={`space-y-5 ${loading ? "opacity-60 pointer-events-none" : ""}`}
            >
              <div className="flex items-center gap-4">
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
                      onClick={() =>
                        avatarInputRef.current && avatarInputRef.current.click()
                      }
                      className="flex items-center gap-2 text-blue-600 text-sm font-medium hover:text-blue-700 transition-colors"
                    >
                      <Upload size={16} />
                      {profile.avatar ? t("profile.changePhoto") : t("profile.uploadPhoto")}
                    </button>

                    {profile.avatar && (
                      <button
                        type="button"
                        onClick={() => setProfile({ ...profile, avatar: "" })}
                        className="flex items-center gap-1 text-red-600 text-sm hover:text-red-700 transition-colors"
                      >
                        <Trash2 size={15} />
                        {t("profile.removePhoto")}
                      </button>
                    )}
                  </div>

                  <p className="text-xs text-slate-500">{t("profile.photoHelp")}</p>
                </div>

                <input
                  ref={avatarInputRef}
                  type="file"
                  accept="image/png,image/jpeg"
                  onChange={handleAvatarChange}
                  className="hidden"
                />
              </div>

              <Field
                label={t("profile.fullName")}
                icon={User}
                value={profile.fullName}
                onChange={(e) => setProfile({ ...profile, fullName: e.target.value })}
                autoComplete="name"
              />

              <Field
                label={t("profile.email")}
                type="email"
                icon={Mail}
                value={profile.email}
                onChange={(e) => setProfile({ ...profile, email: e.target.value })}
                autoComplete="email"
              />

              <Field
                label={t("profile.phone")}
                icon={Phone}
                value={profile.phone}
                onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                autoComplete="tel"
                placeholder="+251 ..."
              />

              <button
                type="submit"
                disabled={saving || loading}
                className="group flex items-center gap-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white px-5 py-3 rounded-lg shadow-md shadow-blue-600/20 hover:shadow-lg transition-all duration-200 disabled:opacity-60"
              >
                {saving ? (
                  <Loader2 size={18} className="animate-spin" />
                ) : (
                  <Save size={18} />
                )}
                {saving ? t("profile.saving") : t("profile.save")}
              </button>
            </form>
          </div>

          {/* Account card and password */}
          <div className="space-y-6">
            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
              <h3 className="flex items-center gap-2 font-semibold text-slate-800 mb-4">
                <BadgeCheck size={18} className="text-blue-600" />
                {t("profile.account")}
              </h3>

              <dl className="space-y-3 text-sm">
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-slate-500">{t("profile.role")}</dt>
                  <dd className="font-medium text-slate-800">
                    {profile.role ? t(`role.${profile.role}`) : "—"}
                  </dd>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <dt className="flex items-center gap-1.5 text-slate-500">
                    <Building2 size={15} />
                    {t("profile.company")}
                  </dt>
                  <dd className="font-medium text-slate-800 text-right truncate max-w-40">
                    {profile.companyName || "—"}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
              <h3 className="flex items-center gap-2 font-semibold text-slate-800">
                <ShieldCheck size={18} className="text-amber-600" />
                {t("profile.securityTitle")}
              </h3>
              <p className="text-sm text-slate-500 mt-1 mb-4">
                {t("profile.securitySubtitle")}
              </p>

              <form onSubmit={changePassword} className="space-y-4">
                <Field
                  label={t("profile.currentPassword")}
                  type="password"
                  icon={Lock}
                  value={password.current}
                  onChange={(e) =>
                    setPassword({ ...password, current: e.target.value })
                  }
                  autoComplete="current-password"
                />

                <Field
                  label={t("profile.newPassword")}
                  type="password"
                  icon={Lock}
                  value={password.newPassword}
                  onChange={(e) =>
                    setPassword({ ...password, newPassword: e.target.value })
                  }
                  autoComplete="new-password"
                />

                <Field
                  label={t("profile.confirmPassword")}
                  type="password"
                  icon={Lock}
                  value={password.confirm}
                  onChange={(e) =>
                    setPassword({ ...password, confirm: e.target.value })
                  }
                  autoComplete="new-password"
                />

                <button
                  type="submit"
                  disabled={savingPassword}
                  className="w-full flex items-center justify-center gap-2 bg-slate-900 hover:bg-slate-800 text-white px-4 py-2.5 rounded-lg text-sm font-medium transition-colors disabled:opacity-60"
                >
                  {savingPassword ? (
                    <Loader2 size={16} className="animate-spin" />
                  ) : (
                    <Lock size={16} />
                  )}
                  {savingPassword
                    ? t("profile.saving")
                    : t("profile.changePassword")}
                </button>
              </form>
            </div>
          </div>

        </div>
      </div>
    </DashboardLayout>
  );
}
