import { useCallback, useEffect, useRef, useState } from "react";
import {
  Bell,
  Check,
  CheckCheck,
  Trash2,
  Send,
  Loader2,
  Info,
  AlertCircle,
  CheckCircle2,
  ClipboardList,
  FolderKanban,
} from "lucide-react";

import DashboardLayout from "../../layouts/DashboardLayout";
import api from "../../services/api";
import { useLanguage } from "../../context/language";
import { readSessionUser } from "../../hooks/useSessionUser";

// One icon for each notification type.
function TypeIcon({ type }) {
  if (type === "task") return <ClipboardList size={16} />;
  if (type === "project") return <FolderKanban size={16} />;
  if (type === "success") return <CheckCircle2 size={16} />;
  if (type === "warning") return <AlertCircle size={16} />;
  return <Info size={16} />;
}

export default function Notifications() {
  const { t } = useLanguage();

  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);
  const messageTimerRef = useRef(null);

  const [form, setForm] = useState({
    title: "",
    message: "",
    audience: "everyone",
  });

  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  const user = readSessionUser();
  const isAdmin = user?.role === "company_admin";

  function showMessage(text, error = false) {
    setMessage(text);
    setIsError(error);

    if (messageTimerRef.current) clearTimeout(messageTimerRef.current);
    messageTimerRef.current = setTimeout(() => {
      setMessage("");
      setIsError(false);
    }, 3000);
  }

  const loadNotifications = useCallback(async () => {
    try {
      const result = await api.get("/notifications");
      setNotifications(result.notifications || []);
      setUnreadCount(result.unreadCount || 0);
    } catch (err) {
      showMessage(err.message || "Could not load the notifications.", true);
    } finally {
      setLoading(false);
    }
  }, []);

  // Wait one turn, then load. This avoids a state update during the first render.
  useEffect(() => {
    const firstLoad = setTimeout(() => loadNotifications(), 0);

    return () => clearTimeout(firstLoad);
  }, [loadNotifications]);

  async function markRead(id) {
    try {
      await api.patch(`/notifications/${id}/read`);
      await loadNotifications();
    } catch (err) {
      showMessage(err.message || "Could not update the notification.", true);
    }
  }

  async function markAllRead() {
    try {
      await api.patch("/notifications/read-all");
      await loadNotifications();
    } catch (err) {
      showMessage(err.message || "Could not update the notifications.", true);
    }
  }

  async function removeNotification(id) {
    try {
      await api.delete(`/notifications/${id}`);
      await loadNotifications();
    } catch (err) {
      showMessage(err.message || "Could not delete the notification.", true);
    }
  }

  async function sendNotification(e) {
    e.preventDefault();

    setSending(true);

    try {
      await api.post("/notifications", {
        title: form.title,
        message: form.message,
        audience: form.audience,
      });

      setForm({ title: "", message: "", audience: "everyone" });
      console.log('before showMessage, message=', JSON.stringify(message));
      showMessage(t("notifications.sent"));
      console.log('after showMessage, called with', JSON.stringify(t("notifications.sent")));
      // TEMP: skip loadNotifications to test banner
      // await loadNotifications();
      console.log('skipped loadNotifications');
    } catch (err) {
      showMessage(err.message || "Could not send the notification.", true);
    } finally {
      setSending(false);
    }
  }

  const totalPages = Math.max(1, Math.ceil(notifications.length / itemsPerPage));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedNotifications = notifications.slice(
    (safePage - 1) * itemsPerPage,
    safePage * itemsPerPage
  );

  return (
    <DashboardLayout>
      <div className="space-y-5">

        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 animate-fade-up">
          <div className="flex items-center gap-3">
            <span className="w-11 h-11 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center">
              <Bell size={22} />
            </span>
            <div>
              <h1 className="text-xl font-bold text-slate-800">
                {t("notifications.title")}
              </h1>
              <p className="text-sm text-slate-500">
                {t("notifications.subtitle")}
              </p>
            </div>
          </div>

          {unreadCount > 0 && (
            <button
              type="button"
              onClick={markAllRead}
              className="flex items-center gap-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-sm px-3 py-2 rounded-lg transition-colors"
            >
              <CheckCheck size={16} />
              {t("notifications.markAll")}
            </button>
          )}
        </div>

        <div className="p-2 bg-yellow-200">DEBUG: message={JSON.stringify(message)}</div>
        <button onClick={() => { console.log('direct setMessage hello'); setMessage('hello world'); }} className="p-2 bg-red-500 text-white">SET MSG DIRECT</button>
        {message && (
          <div
            className={`flex items-center gap-2 p-3 rounded-lg border text-sm animate-fade-up ${
              isError
                ? "bg-red-50 border-red-200 text-red-700"
                : "bg-emerald-50 border-emerald-200 text-emerald-700"
            }`}
          >
            {isError ? <AlertCircle size={18} /> : <CheckCircle2 size={18} />}
            {message}
          </div>
        )}

        <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">

          {/* List */}
          <div className="xl:col-span-2 bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden animate-fade-up">
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
              <h2 className="font-semibold text-sm text-slate-800">
                {t("notifications.list")}
              </h2>
              <span className="text-xs text-slate-500">
                {unreadCount} {t("topbar.unread")}
              </span>
            </div>

            {loading && (
              <p className="p-6 text-center text-sm text-slate-500">
                {t("notifications.loading")}
              </p>
            )}

            {!loading && notifications.length === 0 && (
              <p className="p-8 text-center text-sm text-slate-500">
                {t("notifications.empty")}
              </p>
            )}

            <ul className="divide-y divide-slate-100 max-h-[32rem] overflow-y-auto sidebar-scroll">
              {paginatedNotifications.map((notification) => (
                <li
                  key={notification._id}
                  className={`flex items-start gap-3 px-4 py-3 transition-colors hover:bg-slate-50 ${
                    !notification.isRead ? "bg-blue-50/60" : ""
                  }`}
                >
                  <span
                    className={`mt-0.5 w-8 h-8 shrink-0 rounded-lg flex items-center justify-center ${
                      notification.isRead
                        ? "bg-slate-100 text-slate-500"
                        : "bg-blue-100 text-blue-700"
                    }`}
                  >
                    <TypeIcon type={notification.type} />
                  </span>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-semibold text-slate-800">
                        {notification.title}
                      </p>
                      {!notification.isRead && (
                        <span className="text-[10px] font-semibold bg-blue-600 text-white px-1.5 py-0.5 rounded-full">
                          {t("notifications.new")}
                        </span>
                      )}
                    </div>

                    <p className="text-sm text-slate-600 mt-0.5">
                      {notification.message}
                    </p>

                    <p className="text-xs text-slate-400 mt-1">
                      {new Date(notification.createdAt).toLocaleString()}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {!notification.isRead && (
                      <button
                        type="button"
                        onClick={() => markRead(notification._id)}
                        title={t("topbar.markRead")}
                        className="text-blue-600 hover:text-blue-800 transition-colors"
                      >
                        <Check size={17} />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => removeNotification(notification._id)}
                      title={t("notifications.delete")}
                      className="text-red-500 hover:text-red-700 transition-colors"
                    >
                      <Trash2 size={17} />
                    </button>
                  </div>
                </li>
              ))}
            </ul>

            {notifications.length > itemsPerPage && (
              <div className="flex items-center justify-between px-4 py-3 border-t border-slate-200">
                <p className="text-xs text-slate-500">
                  Page {safePage} of {totalPages}
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    disabled={safePage === 1}
                    className="px-3 py-1.5 border border-slate-200 rounded-lg text-xs text-slate-600 disabled:opacity-50"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    disabled={safePage === totalPages}
                    className="px-3 py-1.5 border border-slate-200 rounded-lg text-xs text-slate-600 disabled:opacity-50"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Send form */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 h-fit animate-fade-up">
            <div className="flex items-center gap-2 mb-1">
              <Send size={16} className="text-blue-600" />
              <h2 className="font-semibold text-sm text-slate-800">
                {t("notifications.send")}
              </h2>
            </div>

            <p className="text-xs text-slate-500 mb-4">
              {t("notifications.sendDesc")}
            </p>

            {!isAdmin ? (
              <p className="text-sm text-slate-500 bg-slate-50 border border-slate-200 rounded-lg p-3">
                {t("notifications.sendDesc")}
              </p>
            ) : (
              <form onSubmit={sendNotification} className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    {t("notifications.titleField")}
                  </label>
                  <input
                    type="text"
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    required
                    maxLength={120}
                    className="w-full border border-slate-200 rounded-lg p-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-500 transition"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    {t("notifications.message")}
                  </label>
                  <textarea
                    value={form.message}
                    onChange={(e) => setForm({ ...form, message: e.target.value })}
                    required
                    maxLength={500}
                    rows={4}
                    className="w-full border border-slate-200 rounded-lg p-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-500 transition resize-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    {t("notifications.audience")}
                  </label>
                  <select
                    value={form.audience}
                    onChange={(e) => setForm({ ...form, audience: e.target.value })}
                    className="w-full border border-slate-200 rounded-lg p-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-500 transition"
                  >
                    <option value="everyone">{t("notifications.everyone")}</option>
                    <option value="managers">{t("notifications.managers")}</option>
                    <option value="employees">{t("notifications.employees")}</option>
                  </select>
                </div>

                <button
                  type="submit"
                  disabled={sending}
                  className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white text-sm font-medium px-4 py-2.5 rounded-lg transition-all disabled:opacity-60"
                >
                  {sending ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
                  {t("notifications.send")}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
