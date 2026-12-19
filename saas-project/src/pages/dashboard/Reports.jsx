import { useCallback, useEffect, useState } from "react";
import { Download, BarChart3, Users, FolderKanban, CheckSquare, Clock } from "lucide-react";
import DashboardLayout from "../../layouts/DashboardLayout";
import api from "../../services/api";

function downloadCsv(filename, rows) {
  const csv = rows
    .map((row) =>
      row
        .map((value) => `"${String(value ?? "").replace(/"/g, '""')}"`)
        .join(",")
    )
    .join("\n");

  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export default function Reports() {
  const [projects, setProjects] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [projectResult, taskResult, employeeResult] = await Promise.all([
        api.get("/projects"),
        api.get("/tasks"),
        api.get("/employees"),
      ]);

      setProjects(projectResult.projects || []);
      setTasks(taskResult.tasks || []);
      setEmployees(employeeResult.employees || []);
    } catch (err) {
      setError(err.message || "Could not load the reports.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const firstLoad = setTimeout(load, 0);
    return () => clearTimeout(firstLoad);
  }, [load]);

  const totalTasks = tasks.length;
  const doneTasks = tasks.filter((t) => t.status === "done").length;
  const inProgressTasks = tasks.filter((t) => t.status === "in_progress").length;
  const todoTasks = tasks.filter((t) => t.status === "todo").length;
  const overdueTasks = tasks.filter((t) => t.isOverdue).length;
  const completionRate =
    totalTasks === 0 ? 0 : Math.round((doneTasks / totalTasks) * 100);

  const activeProjects = projects.filter((p) => p.status === "active").length;
  const completedProjects = projects.filter((p) => p.status === "completed").length;

  function exportTasks() {
    const rows = [
      ["Title", "Project", "Assigned To", "Priority", "Status", "Due Date", "Overdue"],
      ...tasks.map((t) => [
        t.title,
        t.projectId?.title || "",
        t.assignedTo?.fullName || "",
        t.priority,
        t.status,
        t.dueDate ? new Date(t.dueDate).toISOString().slice(0, 10) : "",
        t.isOverdue ? "Yes" : "No",
      ]),
    ];

    downloadCsv("tasks-report.csv", rows);
  }

  function exportProjects() {
    const rows = [
      ["Title", "Status", "Manager", "Progress", "Deadline"],
      ...projects.map((p) => [
        p.title,
        p.status,
        p.manager?.fullName || "",
        `${p.progress || 0}%`,
        p.deadline ? new Date(p.deadline).toISOString().slice(0, 10) : "",
      ]),
    ];

    downloadCsv("projects-report.csv", rows);
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-wrap justify-between items-center gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-800">Reports & Analytics</h1>
            <p className="text-slate-500 mt-1">
              Summary of employees, projects and tasks from live data.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={exportTasks}
              className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2.5 rounded-lg text-sm"
            >
              <Download size={16} />
              Export Tasks CSV
            </button>
            <button
              type="button"
              onClick={exportProjects}
              className="flex items-center gap-2 border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 px-4 py-2.5 rounded-lg text-sm"
            >
              <Download size={16} />
              Export Projects CSV
            </button>
          </div>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg p-4">
            {error}
          </div>
        )}

        {loading ? (
          <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-slate-500">
            Loading reports...
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
              <div className="bg-white p-5 rounded-xl border border-slate-200">
                <div className="flex justify-between">
                  <p className="text-sm text-slate-500">Employees</p>
                  <Users className="text-blue-600" size={22} />
                </div>
                <h2 className="text-3xl font-bold mt-3">{employees.length}</h2>
              </div>

              <div className="bg-white p-5 rounded-xl border border-slate-200">
                <div className="flex justify-between">
                  <p className="text-sm text-slate-500">Projects</p>
                  <FolderKanban className="text-blue-600" size={22} />
                </div>
                <h2 className="text-3xl font-bold mt-3">{projects.length}</h2>
                <p className="text-xs text-slate-500 mt-1">
                  {activeProjects} active · {completedProjects} completed
                </p>
              </div>

              <div className="bg-white p-5 rounded-xl border border-slate-200">
                <div className="flex justify-between">
                  <p className="text-sm text-slate-500">Tasks</p>
                  <CheckSquare className="text-blue-600" size={22} />
                </div>
                <h2 className="text-3xl font-bold mt-3">{totalTasks}</h2>
                <p className="text-xs text-slate-500 mt-1">
                  {doneTasks} done · {inProgressTasks} in progress · {todoTasks} to do
                </p>
              </div>

              <div className="bg-white p-5 rounded-xl border border-slate-200">
                <div className="flex justify-between">
                  <p className="text-sm text-slate-500">Completion</p>
                  <BarChart3 className="text-green-600" size={22} />
                </div>
                <h2 className="text-3xl font-bold mt-3">{completionRate}%</h2>
                <p className="text-xs text-red-600 mt-1">{overdueTasks} overdue</p>
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
              <div className="p-5 border-b border-slate-200 flex items-center gap-2">
                <Clock size={18} className="text-slate-500" />
                <h2 className="text-lg font-bold text-slate-800">Project Progress</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead className="bg-slate-50 text-slate-500 text-sm">
                    <tr>
                      <th className="p-4">Project</th>
                      <th className="p-4">Manager</th>
                      <th className="p-4">Status</th>
                      <th className="p-4">Progress</th>
                      <th className="p-4">Deadline</th>
                    </tr>
                  </thead>
                  <tbody>
                    {projects.map((p) => (
                      <tr key={p._id} className="border-t border-slate-100 hover:bg-slate-50">
                        <td className="p-4 font-semibold text-slate-800">{p.title}</td>
                        <td className="p-4 text-sm text-slate-600">{p.manager?.fullName || "—"}</td>
                        <td className="p-4 text-sm text-slate-600 capitalize">{p.status.replace("_", " ")}</td>
                        <td className="p-4">
                          <div className="flex items-center gap-2">
                            <div className="bg-slate-100 h-2 w-24 rounded-full overflow-hidden">
                              <div
                                className="h-2 bg-blue-600 rounded-full"
                                style={{ width: `${p.progress || 0}%` }}
                              />
                            </div>
                            <span className="text-xs text-slate-600">{p.progress || 0}%</span>
                          </div>
                        </td>
                        <td className="p-4 text-sm text-slate-600">
                          {p.deadline ? new Date(p.deadline).toLocaleDateString() : "—"}
                        </td>
                      </tr>
                    ))}
                    {projects.length === 0 && (
                      <tr>
                        <td colSpan="5" className="text-center p-10 text-slate-500">
                          No projects found.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>
    </DashboardLayout>
  );
}
