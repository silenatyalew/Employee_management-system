import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  FolderKanban,
  Users,
  UserCheck,
  ListTodo,
  CheckSquare,
  Clock,
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Settings as SettingsIcon,
  PieChart,
  Activity,
  Bell,
  Zap,
  Plus,
} from "lucide-react";

import StatCard from "../../components/StatCard";
import InteractiveCard from "../../components/InteractiveCard";
import DashboardLayout from "../../layouts/DashboardLayout";
import api from "../../services/api";
import { useLanguage } from "../../context/language";

// ---------- Small helpers ----------

// Statuses come from the database in lowercase, for example "on_hold".
function getProjectStatus(status) {
  if (status === "completed") {
    return { labelKey: "dashboard.completed", style: "bg-green-100 text-green-700" };
  }

  if (status === "on_hold") {
    return { labelKey: "dashboard.onHold", style: "bg-orange-100 text-orange-700" };
  }

  return { labelKey: "dashboard.active", style: "bg-blue-100 text-blue-700" };
}

function getTaskStatus(status) {
  if (status === "done") {
    return { labelKey: "dashboard.done", style: "bg-green-100 text-green-700" };
  }

  if (status === "in_progress") {
    return { labelKey: "dashboard.inProgressLabel", style: "bg-blue-100 text-blue-700" };
  }

  return { labelKey: "dashboard.toDoLabel", style: "bg-slate-100 text-slate-600" };
}

function getPriorityStyle(priority) {
  if (priority === "high") return "bg-red-100 text-red-700";
  if (priority === "low") return "bg-green-100 text-green-700";
  return "bg-orange-100 text-orange-700";
}

function formatDate(value) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "No date";

  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function getSubscriptionBadge(status) {
  if (status === "active") {
    return { label: "Active", style: "bg-green-100 text-green-700" };
  }
  if (status === "trial") {
    return { label: "Trial", style: "bg-blue-100 text-blue-700" };
  }
  if (status === "cancelled") {
    return { label: "Cancelled", style: "bg-slate-200 text-slate-700" };
  }
  return { label: "Expired", style: "bg-red-100 text-red-700" };
}

function getInvoiceBadge(status) {
  if (status === "paid") return "bg-green-100 text-green-700";
  if (status === "failed") return "bg-red-100 text-red-700";
  if (status === "refunded") return "bg-purple-100 text-purple-700";
  if (status === "cancelled") return "bg-slate-200 text-slate-700";
  return "bg-orange-100 text-orange-700";
}

export default function AdminDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);

  let user = null;

  try {
    user = JSON.parse(sessionStorage.getItem("user") || "null");
  } catch {
    // Keep the guest value when the saved data is broken.
  }

  const isAdmin = user?.role === "company_admin";
  const isManager = user?.role === "manager";
  const canCreateTask = isAdmin || isManager;
  const { t } = useLanguage();

  // Load the real numbers from the dashboard API.
  const loadDashboard = useCallback(async () => {
    try {
      const result = await api.get("/dashboard?recent=5");
      setData(result);
      setError("");
    } catch (err) {
      setError(err.message || "Could not load the dashboard.");
    } finally {
      setLoading(false);
    }
  }, []);

  // Load the notifications of this user.
  const loadNotifications = useCallback(async () => {
    try {
      const result = await api.get("/notifications");
      setNotifications(result.notifications || []);
      setUnreadCount(result.unreadCount || 0);
    } catch {
      // The dashboard still works without notifications.
    }
  }, []);

  // Load once, then again every 30 seconds.
  useEffect(() => {
    const firstLoad = setTimeout(() => {
      loadDashboard();
      loadNotifications();
    }, 0);

    const interval = setInterval(() => {
      loadDashboard();
      loadNotifications();
    }, 30000);

    return () => {
      clearTimeout(firstLoad);
      clearInterval(interval);
    };
  }, [loadDashboard, loadNotifications]);

  const stats = data?.stats;
  const recentProjects = data?.recentProjects || [];
  const recentTasks = data?.recentTasks || [];
  const projectProgress = data?.projectProgress || [];
  const monthlyActivity = data?.monthlyActivity || [];
  const taskStatus = data?.taskStatusBreakdown || {
    todo: 0,
    in_progress: 0,
    done: 0,
  };

  const pendingTasks =
    (stats?.todoTasks || 0) + (stats?.inProgressTasks || 0);

  // Task status pie chart. Use a conic gradient so no chart library is needed.
  const pieTotal = taskStatus.todo + taskStatus.in_progress + taskStatus.done;
  const donePercent = pieTotal ? (taskStatus.done / pieTotal) * 100 : 0;
  const progressPercent = pieTotal
    ? (taskStatus.in_progress / pieTotal) * 100
    : 0;

  const pieStyle = {
    background:
      pieTotal === 0
        ? "#e2e8f0"
        : `conic-gradient(#22c55e 0 ${donePercent}%, #3b82f6 ${donePercent}% ${
            donePercent + progressPercent
          }%, #94a3b8 ${donePercent + progressPercent}% 100%)`,
  };

  // Monthly activity chart scale.
  const monthMax = Math.max(
    1,
    ...monthlyActivity.map((item) => Math.max(item.created, item.completed))
  );

  const unreadNotifications = notifications.filter((item) => !item.isRead);
  const visibleNotifications = (unreadNotifications.length
    ? unreadNotifications
    : notifications
  ).slice(0, 5);

  return (
    <DashboardLayout>
      <div className="space-y-4">

        {/* Page Heading */}
        <div className="flex flex-wrap justify-between items-center gap-3 animate-fade-up">
          <div>
            <h1 className="text-2xl font-bold text-slate-800">
              {t("nav.dashboard")}
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Welcome back! Here&apos;s what&apos;s happening today.
            </p>
          </div>


        </div>

        {/* Error */}
        {error && (
          <div className="flex flex-wrap items-center justify-between gap-2 bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 rounded-lg animate-fade-up">
            <span className="flex items-center gap-2">
              <AlertTriangle size={16} />
              {error}
            </span>

            <button
              type="button"
              onClick={() => loadDashboard()}
              className="text-xs font-semibold underline"
            >
              {t("dashboard.tryAgain")}
            </button>
          </div>
        )}

        {/* Statistics */}
        <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3">

          <div className="animate-fade-up" style={{ animationDelay: "60ms" }}>
            <StatCard
              title={t("dashboard.totalEmployees")}
              value={
                loading
                  ? "—"
                  : (stats?.employees ?? 0) + (stats?.interns ?? 0)
              }
              change={`${stats?.interns ?? 0} ${t("dashboard.interns")} · ${
                stats?.inactiveUsers ?? 0
              } ${t("dashboard.inactive")}`}
              icon={Users}
              color="bg-purple-100 text-purple-600"
            />
          </div>

          <div className="animate-fade-up" style={{ animationDelay: "110ms" }}>
            <StatCard
              title={t("dashboard.totalManagers")}
              value={loading ? "—" : stats?.managers ?? 0}
              change={t("dashboard.managersHint")}
              icon={UserCheck}
              color="bg-indigo-100 text-indigo-600"
            />
          </div>

          <div className="animate-fade-up" style={{ animationDelay: "160ms" }}>
            <StatCard
              title={t("dashboard.totalProjects")}
              value={loading ? "—" : stats?.totalProjects ?? 0}
              change={`${stats?.completedProjects ?? 0} ${t("dashboard.projectsCompleted")}`}
              icon={FolderKanban}
              color="bg-blue-100 text-blue-600"
            />
          </div>

          <div className="animate-fade-up" style={{ animationDelay: "210ms" }}>
            <StatCard
              title={t("dashboard.totalTasks")}
              value={loading ? "—" : stats?.totalTasks ?? 0}
              change={`${stats?.overdueTasks ?? 0} ${t("dashboard.overdueTasks")}`}
              icon={ListTodo}
              color="bg-slate-100 text-slate-600"
            />
          </div>

          <div className="animate-fade-up" style={{ animationDelay: "260ms" }}>
            <StatCard
              title={t("dashboard.completedTasks")}
              value={loading ? "—" : stats?.doneTasks ?? 0}
              change={`${stats?.completionRate ?? 0}% ${t("dashboard.completionRate")}`}
              icon={CheckSquare}
              color="bg-green-100 text-green-600"
            />
          </div>

          <div className="animate-fade-up" style={{ animationDelay: "310ms" }}>
            <StatCard
              title={t("dashboard.pendingTasks")}
              value={loading ? "—" : pendingTasks}
              change={`${stats?.todoTasks ?? 0} ${t("dashboard.toDo")} · ${
                stats?.inProgressTasks ?? 0
              } ${t("dashboard.inProgress")}`}
              icon={Clock}
              color="bg-orange-100 text-orange-600"
            />
          </div>

        </div>

        {/* Charts */}
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-3">

          {/* Project Progress Chart */}
          <InteractiveCard className="bg-white rounded-lg border border-slate-200 shadow-sm p-4 animate-fade-up" style={{ animationDelay: "340ms" }}>
            <div className="flex items-center gap-2 mb-4">
              <BarChart3 size={16} className="text-blue-600" />
              <h2 className="font-semibold text-sm text-slate-800">
                {t("dashboard.projectProgress")}
              </h2>
            </div>

            {projectProgress.length === 0 ? (
              <p className="text-sm text-slate-500 py-6 text-center">
                {t("dashboard.noProjects")}
              </p>
            ) : (
              <ul className="space-y-3">
                {projectProgress.map((project) => (
                  <li key={project._id}>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-slate-700 font-medium truncate pr-2">
                        {project.title}
                      </span>
                      <span className="text-slate-500 tabular-nums">
                        {project.progress || 0}%
                      </span>
                    </div>

                    <div className="bg-slate-100 h-2 rounded-full overflow-hidden shimmer-bar">
                      <div
                        className="bg-blue-600 h-2 rounded-full transition-all duration-500"
                        style={{ width: `${project.progress || 0}%` }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </InteractiveCard>

          {/* Task Status Pie Chart */}
          <InteractiveCard className="bg-white rounded-lg border border-slate-200 shadow-sm p-4 animate-fade-up" style={{ animationDelay: "380ms" }}>
            <div className="flex items-center gap-2 mb-4">
              <PieChart size={16} className="text-green-600" />
              <h2 className="font-semibold text-sm text-slate-800">
                {t("dashboard.taskStatus")}
              </h2>
            </div>

            <div className="flex items-center gap-5">
              <div
                className="pie-chart w-28 h-28 rounded-full shrink-0"
                style={pieStyle}
                role="img"
                aria-label="Task status pie chart"
              />

              <ul className="space-y-2 text-xs flex-1">
                <li className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-slate-600">
                    <span className="w-2.5 h-2.5 rounded-full bg-green-500" />
                    {t("dashboard.done")}
                  </span>
                  <span className="font-semibold text-slate-800 tabular-nums">
                    {taskStatus.done}
                  </span>
                </li>

                <li className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-slate-600">
                    <span className="w-2.5 h-2.5 rounded-full bg-blue-500" />
                    {t("dashboard.inProgressLabel")}
                  </span>
                  <span className="font-semibold text-slate-800 tabular-nums">
                    {taskStatus.in_progress}
                  </span>
                </li>

                <li className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-slate-600">
                    <span className="w-2.5 h-2.5 rounded-full bg-slate-400" />
                    {t("dashboard.toDoLabel")}
                  </span>
                  <span className="font-semibold text-slate-800 tabular-nums">
                    {taskStatus.todo}
                  </span>
                </li>
              </ul>
            </div>
          </InteractiveCard>

          {/* Monthly Activity Chart */}
          <InteractiveCard className="bg-white rounded-lg border border-slate-200 shadow-sm p-4 animate-fade-up" style={{ animationDelay: "420ms" }}>
            <div className="flex items-center gap-2 mb-1">
              <Activity size={16} className="text-purple-600" />
              <h2 className="font-semibold text-sm text-slate-800">
                {t("dashboard.monthlyActivity")}
              </h2>
            </div>

            <div className="flex items-center gap-3 text-[11px] text-slate-500 mb-3">
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded bg-blue-500" /> {t("dashboard.created")}
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded bg-green-500" /> {t("dashboard.completed")}
              </span>
            </div>

            <div className="flex items-end justify-between gap-2 h-28">
              {monthlyActivity.map((item) => (
                <div
                  key={item.month}
                  className="flex flex-col items-center gap-1 flex-1 h-full justify-end"
                >
                  <div className="flex items-end gap-0.5 h-full w-full justify-center">
                    <div
                      className="month-bar w-2.5 bg-blue-500 rounded-t"
                      style={{
                        height: `${(item.created / monthMax) * 100}%`,
                      }}
                      title={`${item.created} created`}
                    />
                    <div
                      className="month-bar w-2.5 bg-green-500 rounded-t"
                      style={{
                        height: `${(item.completed / monthMax) * 100}%`,
                      }}
                      title={`${item.completed} completed`}
                    />
                  </div>

                  <span className="text-[10px] text-slate-500">
                    {item.month}
                  </span>
                </div>
              ))}
            </div>
          </InteractiveCard>

        </div>

        {/* Quick Actions + Notifications */}
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-3">

          {/* Quick Actions */}
          <InteractiveCard className="bg-white rounded-lg border border-slate-200 shadow-sm p-4 animate-fade-up" style={{ animationDelay: "460ms" }}>
            <div className="flex items-center gap-2 mb-3">
              <Zap size={16} className="text-orange-500" />
              <h2 className="font-semibold text-sm text-slate-800">
                {t("dashboard.quickActions")}
              </h2>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <Link
                to={isAdmin ? "/projects?create=1" : "/projects"}
                className="quick-action flex items-center gap-2 border border-slate-200 rounded-lg px-3 py-2.5 text-xs font-medium text-slate-700 hover:bg-blue-50 hover:border-blue-200"
                onMouseMove={(e) => {
                  const r = e.currentTarget.getBoundingClientRect();
                  e.currentTarget.style.setProperty("--mx", `${((e.clientX - r.left) / r.width) * 100}%`);
                  e.currentTarget.style.setProperty("--my", `${((e.clientY - r.top) / r.height) * 100}%`);
                }}
              >
                <span className="p-1.5 rounded-lg bg-blue-100 text-blue-600 quick-icon">
                  <FolderKanban size={15} />
                </span>
                {isAdmin ? "Create Project" : t("nav.projects")}
              </Link>

              <Link
                to={canCreateTask ? "/tasks?create=1" : "/tasks"}
                className="quick-action flex items-center gap-2 border border-slate-200 rounded-lg px-3 py-2.5 text-xs font-medium text-slate-700 hover:bg-green-50 hover:border-green-200"
                onMouseMove={(e) => {
                  const r = e.currentTarget.getBoundingClientRect();
                  e.currentTarget.style.setProperty("--mx", `${((e.clientX - r.left) / r.width) * 100}%`);
                  e.currentTarget.style.setProperty("--my", `${((e.clientY - r.top) / r.height) * 100}%`);
                }}
              >
                <span className="p-1.5 rounded-lg bg-green-100 text-green-600 quick-icon">
                  <Plus size={15} />
                </span>
                {canCreateTask ? "Create Task" : t("nav.tasks")}
              </Link>

              <Link
                to={isAdmin ? "/employees?create=1" : "/employees"}
                className="quick-action flex items-center gap-2 border border-slate-200 rounded-lg px-3 py-2.5 text-xs font-medium text-slate-700 hover:bg-purple-50 hover:border-purple-200"
                onMouseMove={(e) => {
                  const r = e.currentTarget.getBoundingClientRect();
                  e.currentTarget.style.setProperty("--mx", `${((e.clientX - r.left) / r.width) * 100}%`);
                  e.currentTarget.style.setProperty("--my", `${((e.clientY - r.top) / r.height) * 100}%`);
                }}
              >
                <span className="p-1.5 rounded-lg bg-purple-100 text-purple-600 quick-icon">
                  <Users size={15} />
                </span>
                {isAdmin ? "Create Employee" : t("nav.employees")}
              </Link>

              <Link
                to="/settings"
                className="quick-action flex items-center gap-2 border border-slate-200 rounded-lg px-3 py-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:border-slate-300"
                onMouseMove={(e) => {
                  const r = e.currentTarget.getBoundingClientRect();
                  e.currentTarget.style.setProperty("--mx", `${((e.clientX - r.left) / r.width) * 100}%`);
                  e.currentTarget.style.setProperty("--my", `${((e.clientY - r.top) / r.height) * 100}%`);
                }}
              >
                <span className="p-1.5 rounded-lg bg-slate-100 text-slate-600 quick-icon">
                  <SettingsIcon size={15} />
                </span>
                {t("nav.settings")}
              </Link>
            </div>
          </InteractiveCard>

          {/* Notifications */}
          <InteractiveCard className="xl:col-span-2 bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden animate-fade-up" style={{ animationDelay: "500ms" }}>
            <div className="px-4 py-3 border-b border-slate-200 flex justify-between items-center">
              <div className="flex items-center gap-2">
                <Bell size={15} className="text-slate-600" />
                <h2 className="font-semibold text-sm text-slate-800">
                  {t("dashboard.notifications")}
                </h2>
                {unreadCount > 0 && (
                  <span className="bg-red-100 text-red-700 text-[10px] font-semibold px-1.5 py-0.5 rounded-full">
                    {unreadCount} {t("dashboard.new")}
                  </span>
                )}
              </div>
            </div>

            <ul className="divide-y divide-slate-100 max-h-48 overflow-y-auto sidebar-scroll">
              {visibleNotifications.length === 0 && (
                <li className="px-4 py-6 text-center text-sm text-slate-500">
                  {t("dashboard.noNotifications")}
                </li>
              )}

              {visibleNotifications.map((notification) => (
                <li
                  key={notification._id}
                  className={`notif-item px-4 py-2.5 ${
                    !notification.isRead ? "bg-blue-50/60" : ""
                  }`}
                >
                  <p className="text-xs font-medium text-slate-800">
                    {notification.title}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                    {notification.message}
                  </p>
                </li>
              ))}
            </ul>
          </InteractiveCard>

        </div>

        <div className="grid grid-cols-1 xl:grid-cols-3 gap-3">

          {/* Recent Projects */}
          <InteractiveCard className="xl:col-span-2 bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden animate-fade-up" style={{ animationDelay: "540ms" }}>

            <div className="px-4 py-3 border-b border-slate-200 flex justify-between items-center">
              <div>
                <h2 className="font-semibold text-sm text-slate-800">
                  {t("dashboard.recentProjects")}
                </h2>
                <p className="text-xs text-slate-500">
                  {t("dashboard.progressHint")}
                </p>
              </div>

              <Link
                to="/projects"
                className="group flex items-center gap-1 text-blue-600 text-xs font-semibold hover:gap-1.5 transition-all"
              >
                {t("dashboard.viewAll")}
                <ArrowRight size={13} />
              </Link>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-slate-50 text-slate-500 text-[11px] uppercase tracking-wide">
                  <tr>
                    <th className="px-4 py-2 font-semibold">{t("dashboard.project")}</th>
                    <th className="px-4 py-2 font-semibold">{t("dashboard.manager")}</th>
                    <th className="px-4 py-2 font-semibold">{t("dashboard.status")}</th>
                    <th className="px-4 py-2 font-semibold">{t("dashboard.progress")}</th>
                  </tr>
                </thead>

                <tbody>
                  {loading && (
                    <tr className="border-t border-slate-100">
                      <td colSpan={4} className="px-4 py-6 text-center text-sm text-slate-500">
                        {t("dashboard.loadingProjects")}
                      </td>
                    </tr>
                  )}

                  {!loading && recentProjects.length === 0 && (
                    <tr className="border-t border-slate-100">
                      <td colSpan={4} className="px-4 py-6 text-center text-sm text-slate-500">
                        <p>{t("dashboard.noProjectsHint")}</p>
                      </td>
                    </tr>
                  )}

                  {recentProjects.map((project) => {
                    const status = getProjectStatus(project.status);

                    return (
                      <tr
                        key={project._id}
                        className="table-row-hover border-t border-slate-100 hover:bg-slate-50/80 transition-colors"
                      >
                        <td className="px-4 py-2.5 text-sm font-medium text-slate-800">
                          {project.title}
                        </td>

                        <td className="px-4 py-2.5 text-xs text-slate-500">
                          {project.manager?.fullName || t("dashboard.unassigned")}
                        </td>

                        <td className="px-4 py-2.5">
                          <span
                            className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-medium ${status.style}`}
                          >
                            {t(status.labelKey)}
                          </span>
                        </td>

                        <td className="px-4 py-2.5 min-w-40">
                          <div className="flex items-center gap-2">
                            <div className="flex-1 bg-slate-100 h-1.5 rounded-full overflow-hidden shimmer-bar">
                              <div
                                className="bg-blue-600 h-1.5 rounded-full animate-grow-bar"
                                style={{ width: `${project.progress || 0}%` }}
                              />
                            </div>

                            <span className="text-[11px] text-slate-600 w-8 text-right tabular-nums">
                              {project.progress || 0}%
                            </span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </InteractiveCard>

          {/* Recent Tasks */}
          <InteractiveCard className="bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden animate-fade-up" style={{ animationDelay: "580ms" }}>

            <div className="px-4 py-3 border-b border-slate-200 flex justify-between items-center gap-2">
              <div>
                <h2 className="font-semibold text-sm text-slate-800">
                  {t("dashboard.recentTasks")}
                </h2>
                <p className="text-xs text-slate-500">
                  {t("dashboard.tasksHint")}
                </p>
              </div>

              <Link
                to="/tasks"
                className="group flex items-center gap-1 text-blue-600 text-xs font-semibold hover:gap-1.5 transition-all shrink-0"
              >
                {t("dashboard.viewAll")}
                <ArrowRight size={13} />
              </Link>
            </div>

            <ul className="divide-y divide-slate-100 max-h-80 overflow-y-auto sidebar-scroll">
              {loading && (
                <li className="px-4 py-6 text-center text-sm text-slate-500">
                  {t("dashboard.loadingTasks")}
                </li>
              )}

              {!loading && recentTasks.length === 0 && (
                <li className="px-4 py-6 text-center text-sm text-slate-500">
                  {t("dashboard.noTasks")}
                </li>
              )}

              {recentTasks.map((task) => {
                const status = getTaskStatus(task.status);
                // The backend adds this flag for every task.
                const isOverdue = task.isOverdue === true;

                return (
                  <li
                    key={task._id}
                    className="px-4 py-2.5 hover:bg-slate-50/80 transition-all duration-200 hover:translate-x-1"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs font-medium text-slate-800 leading-snug">
                        {task.title}
                      </p>

                      <span
                        className={`shrink-0 px-1.5 py-0.5 rounded-full text-[10px] font-medium ${getPriorityStyle(
                          task.priority
                        )}`}
                      >
                        {t(`priority.${task.priority}`)}
                      </span>
                    </div>

                    <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                      {task.projectId?.title || t("dashboard.noProject")} ·{" "}
                      {task.assignedTo?.fullName || t("dashboard.unassigned")}
                    </p>

                    <div className="flex items-center justify-between gap-2 mt-1">
                      <span
                        className={`px-1.5 py-0.5 rounded-full text-[10px] font-medium ${status.style}`}
                      >
                        {t(status.labelKey)}
                      </span>

                      <span
                        className={`text-[10px] ${
                          isOverdue ? "text-red-600 font-medium" : "text-slate-400"
                        }`}
                      >
                        {isOverdue
                          ? `${t("dashboard.overdue")} · `
                          : `${t("dashboard.due")} `}
                        {formatDate(task.dueDate)}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          </InteractiveCard>

        </div>

      </div>
    </DashboardLayout>
  );
}
