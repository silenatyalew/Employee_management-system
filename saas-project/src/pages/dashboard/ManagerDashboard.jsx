import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  FolderKanban,
  Users,
  ListTodo,
  CheckSquare,
  Clock,
  AlertTriangle,
  RefreshCw,
  ArrowRight,
  Bell,
} from "lucide-react";

import StatCard from "../../components/StatCard";
import DashboardLayout from "../../layouts/DashboardLayout";
import api from "../../services/api";
import { useLanguage } from "../../context/language";

function formatDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "No date";

  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function getStatusStyle(status) {
  if (status === "done") return "bg-green-100 text-green-700";
  if (status === "in_progress") return "bg-blue-100 text-blue-700";
  return "bg-slate-100 text-slate-600";
}

function getStatusLabel(status) {
  if (status === "done") return "Done";
  if (status === "in_progress") return "In Progress";
  return "To Do";
}

export default function ManagerDashboard() {
  const { t } = useLanguage();

  const [data, setData] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const loadData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);

    try {
      const [dashboardResult, notificationResult] = await Promise.all([
        api.get("/dashboard?recent=5"),
        api.get("/notifications"),
      ]);

      setData(dashboardResult);
      setNotifications(notificationResult.notifications || []);
      setError("");
    } catch (err) {
      setError(err.message || "Could not load the dashboard.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    const firstLoad = setTimeout(() => loadData(), 0);
    return () => clearTimeout(firstLoad);
  }, [loadData]);

  const stats = data?.stats;
  const recentProjects = data?.recentProjects || [];
  const recentTasks = data?.recentTasks || [];
  const projectProgress = data?.projectProgress || [];

  const pendingTasks = (stats?.todoTasks || 0) + (stats?.inProgressTasks || 0);
  const teamMembers = (stats?.employees || 0) + (stats?.interns || 0);

  return (
    <DashboardLayout>
      <div className="space-y-4">

        {/* Page Heading */}
        <div className="flex flex-wrap justify-between items-center gap-3">
          <div>
            <h1 className="text-xl font-bold text-slate-800">
              {t("dashboard.managerTitle")}
            </h1>
            <p className="text-sm text-slate-500">
              {t("dashboard.teamSubtitle")}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => loadData(true)}
              disabled={refreshing}
              className="flex items-center gap-1.5 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-60 text-slate-700 text-xs font-medium px-3 py-2 rounded-md"
            >
              <RefreshCw size={14} className={refreshing ? "animate-spin" : ""} />
              {t("dashboard.refresh")}
            </button>
          </div>
        </div>

        {error && (
          <div className="flex items-center justify-between gap-2 bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 rounded-lg">
            <span className="flex items-center gap-2">
              <AlertTriangle size={16} />
              {error}
            </span>
            <button
              type="button"
              onClick={() => loadData(true)}
              className="text-xs font-semibold underline"
            >
              {t("dashboard.tryAgain")}
            </button>
          </div>
        )}

        {/* Statistics */}
        <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3">
          <StatCard
            title={t("dashboard.myProjects")}
            value={loading ? "—" : stats?.totalProjects ?? 0}
            change={`${stats?.completedProjects ?? 0} ${t("dashboard.projectsCompleted")}`}
            icon={FolderKanban}
            color="bg-blue-100 text-blue-600"
          />
          <StatCard
            title={t("dashboard.teamMembers")}
            value={loading ? "—" : teamMembers}
            change={`${stats?.managers ?? 0} ${t("dashboard.totalManagers")}`}
            icon={Users}
            color="bg-purple-100 text-purple-600"
          />
          <StatCard
            title={t("dashboard.totalTasks")}
            value={loading ? "—" : stats?.totalTasks ?? 0}
            change={`${stats?.overdueTasks ?? 0} ${t("dashboard.overdueTasks")}`}
            icon={ListTodo}
            color="bg-slate-100 text-slate-600"
          />
          <StatCard
            title={t("dashboard.completedTasks")}
            value={loading ? "—" : stats?.doneTasks ?? 0}
            change={`${stats?.completionRate ?? 0}% ${t("dashboard.completionRate")}`}
            icon={CheckSquare}
            color="bg-green-100 text-green-600"
          />
          <StatCard
            title={t("dashboard.pendingTasks")}
            value={loading ? "—" : pendingTasks}
            change={`${stats?.inProgressTasks ?? 0} ${t("dashboard.inProgress")}`}
            icon={Clock}
            color="bg-orange-100 text-orange-600"
          />
          <StatCard
            title={t("dashboard.overdue")}
            value={loading ? "—" : stats?.overdueTasks ?? 0}
            change={t("dashboard.tasksHint")}
            icon={AlertTriangle}
            color="bg-red-100 text-red-600"
          />
        </div>

        {/* Project progress + Recent tasks */}
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">

          <div className="bg-white rounded-lg border border-slate-200 shadow-sm p-4">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-semibold text-sm text-slate-800">
                {t("dashboard.projectProgress")}
              </h2>
              <Link
                to="/projects"
                className="flex items-center gap-1 text-blue-600 text-xs font-semibold hover:underline"
              >
                {t("dashboard.viewAll")}
                <ArrowRight size={13} />
              </Link>
            </div>

            {loading ? (
              <p className="text-sm text-slate-500 py-6 text-center">
                {t("dashboard.loadingProjects")}
              </p>
            ) : projectProgress.length === 0 ? (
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
                    <div className="bg-slate-100 h-2 rounded-full overflow-hidden">
                      <div
                        className="bg-blue-600 h-2 rounded-full transition-all duration-500"
                        style={{ width: `${project.progress || 0}%` }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 flex justify-between items-center">
              <h2 className="font-semibold text-sm text-slate-800">
                {t("dashboard.recentTasks")}
              </h2>
              <Link
                to="/tasks"
                className="flex items-center gap-1 text-blue-600 text-xs font-semibold hover:underline"
              >
                {t("dashboard.viewAll")}
                <ArrowRight size={13} />
              </Link>
            </div>

            <ul className="divide-y divide-slate-100 max-h-72 overflow-y-auto sidebar-scroll">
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

              {recentTasks.map((task) => (
                <li key={task._id} className="px-4 py-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs font-medium text-slate-800">
                      {task.title}
                    </p>
                    <span
                      className={`shrink-0 px-1.5 py-0.5 rounded-full text-[10px] font-medium ${getStatusStyle(
                        task.status
                      )}`}
                    >
                      {getStatusLabel(task.status)}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                    {task.projectId?.title || t("dashboard.noProject")} ·{" "}
                    {task.assignedTo?.fullName || t("dashboard.unassigned")} ·{" "}
                    {formatDate(task.dueDate)}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Recent projects + Notifications */}
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-3">

          <div className="xl:col-span-2 bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200">
              <h2 className="font-semibold text-sm text-slate-800">
                {t("dashboard.recentProjects")}
              </h2>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-slate-50 text-slate-500 text-[11px] uppercase tracking-wide">
                  <tr>
                    <th className="px-4 py-2 font-semibold">{t("dashboard.project")}</th>
                    <th className="px-4 py-2 font-semibold">{t("dashboard.status")}</th>
                    <th className="px-4 py-2 font-semibold">{t("dashboard.progress")}</th>
                  </tr>
                </thead>
                <tbody>
                  {!loading && recentProjects.length === 0 && (
                    <tr className="border-t border-slate-100">
                      <td colSpan={3} className="px-4 py-6 text-center text-sm text-slate-500">
                        {t("dashboard.noProjects")}
                      </td>
                    </tr>
                  )}

                  {recentProjects.map((project) => (
                    <tr key={project._id} className="border-t border-slate-100">
                      <td className="px-4 py-2.5 text-sm font-medium text-slate-800">
                        {project.title}
                      </td>
                      <td className="px-4 py-2.5 text-xs text-slate-500 capitalize">
                        {String(project.status || "").replace("_", " ")}
                      </td>
                      <td className="px-4 py-2.5 min-w-36">
                        <div className="flex items-center gap-2">
                          <div className="flex-1 bg-slate-100 h-1.5 rounded-full overflow-hidden">
                            <div
                              className="bg-blue-600 h-1.5 rounded-full"
                              style={{ width: `${project.progress || 0}%` }}
                            />
                          </div>
                          <span className="text-[11px] text-slate-600 w-8 text-right tabular-nums">
                            {project.progress || 0}%
                          </span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 flex items-center gap-2">
              <Bell size={15} className="text-slate-600" />
              <h2 className="font-semibold text-sm text-slate-800">
                {t("dashboard.notifications")}
              </h2>
            </div>

            <ul className="divide-y divide-slate-100 max-h-64 overflow-y-auto sidebar-scroll">
              {notifications.length === 0 && (
                <li className="px-4 py-6 text-center text-sm text-slate-500">
                  {t("dashboard.noNotifications")}
                </li>
              )}

              {notifications.slice(0, 6).map((notification) => (
                <li
                  key={notification._id}
                  className={`px-4 py-2.5 ${!notification.isRead ? "bg-blue-50/60" : ""}`}
                >
                  <p className="text-xs font-medium text-slate-800">
                    {notification.title}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {notification.message}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </div>

      </div>
    </DashboardLayout>
  );
}
