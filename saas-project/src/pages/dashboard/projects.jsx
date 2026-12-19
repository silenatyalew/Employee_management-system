import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  FolderKanban,
  X,
  RefreshCw,
  AlertTriangle
} from "lucide-react";

import DashboardLayout from "../../layouts/DashboardLayout";
import { useSearch } from "../../context/SearchContext";
import api from "../../services/api";

// Read the saved login of the current user.
function readUser() {
  try {
    return JSON.parse(sessionStorage.getItem("user") || "null");
  } catch {
    return null;
  }
}

const emptyForm = {
  title: "",
  manager: "",
  status: "active",
  deadline: "",
  description: "",
  teamMembers: []
};

// The database uses lowercase statuses. Show a friendly label for each one.
function getStatus(status) {
  if (status === "completed") {
    return { label: "Completed", style: "bg-green-100 text-green-700" };
  }

  if (status === "on_hold") {
    return { label: "On Hold", style: "bg-orange-100 text-orange-700" };
  }

  return { label: "Active", style: "bg-blue-100 text-blue-700" };
}

function formatDate(value) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "No date";

  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  });
}

// A date input needs the yyyy-mm-dd form.
function toInputDate(value) {
  if (!value) return "";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "";

  return date.toISOString().slice(0, 10);
}

export default function Projects() {
  const user = readUser();
  const isAdmin = user?.role === "company_admin";
  const isManager = user?.role === "manager";

  const [projects, setProjects] = useState([]);
  const [managers, setManagers] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  // The dashboard can open this page with ?create=1 to show the form at once.
  const [searchParams] = useSearchParams();
  const [showModal, setShowModal] = useState(
    searchParams.get("create") === "1"
  );
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);

  // Sync with global topbar search
  const { searchQuery } = useSearch();
  const activeSearch = searchQuery || search;

  // The backend sends only the projects that this user may see.
  const loadProjects = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);

    try {
      const result = await api.get("/projects");
      setProjects(result.projects || []);
      setError("");
    } catch (err) {
      setError(err.message || "Could not load the projects.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  // Only the company admin may open the employee list.
  const loadManagers = useCallback(async () => {
    if (!isAdmin) return;

    try {
      const result = await api.get("/employees?role=manager&status=active&sort=name");
      setManagers(result.employees || []);
    } catch {
      // The project page still works without the manager list.
      setManagers([]);
    }
  }, [isAdmin]);

  // Load the employees and interns who can join a project team.
  // Only the admin and the manager may read this list.
  const loadEmployees = useCallback(async () => {
    if (!isAdmin && !isManager) return;

    try {
      const result = await api.get("/employees?status=active&sort=name");
      const staff = (result.employees || []).filter(
        (item) => item.role === "employee" || item.role === "intern"
      );

      setEmployees(staff);
    } catch {
      // The page still works without the team list.
      setEmployees([]);
    }
  }, [isAdmin, isManager]);

  // Load once. The small timeout keeps the first state update out of the render.
  useEffect(() => {
    const firstLoad = setTimeout(() => {
      loadProjects();
      loadManagers();
      loadEmployees();
    }, 0);

    return () => clearTimeout(firstLoad);
  }, [loadProjects, loadManagers, loadEmployees]);

  // Only the admin, or the manager of this project, may change it.
  function canManage(project) {
    if (isAdmin) return true;

    if (!isManager || !project.manager) return false;

    return String(project.manager._id) === String(user?.id);
  }

  const filteredProjects = projects.filter((project) => {
    const managerName = project.manager?.fullName || "";
    const text = activeSearch.toLowerCase();

    const matchesSearch =
      project.title.toLowerCase().includes(text) ||
      managerName.toLowerCase().includes(text) ||
      (project.description || "").toLowerCase().includes(text);

    const matchesFilter = filter === "all" || project.status === filter;

    return matchesSearch && matchesFilter;
  });

  // Reset to the first page when the search or filter changes.
  const [prevFilters, setPrevFilters] = useState({
    search: activeSearch,
    filter
  });
  if (prevFilters.search !== activeSearch || prevFilters.filter !== filter) {
    setPrevFilters({ search: activeSearch, filter });
    setCurrentPage(1);
  }

  const totalPages = Math.max(1, Math.ceil(filteredProjects.length / itemsPerPage));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedProjects = filteredProjects.slice(
    (safePage - 1) * itemsPerPage,
    safePage * itemsPerPage
  );

  const totalProjects = projects.length;
  const activeProjects = projects.filter((p) => p.status === "active").length;
  const completedProjects = projects.filter(
    (p) => p.status === "completed"
  ).length;

  function openCreateModal() {
    setEditing(null);
    setForm(emptyForm);
    setFormError("");
    setShowModal(true);
  }

  function openEditModal(project) {
    setEditing(project);
    setForm({
      title: project.title,
      manager: project.manager?._id || "",
      status: project.status,
      deadline: toInputDate(project.deadline),
      description: project.description || "",
      teamMembers: (project.teamMembers || []).map((member) => member._id)
    });
    setFormError("");
    setShowModal(true);
  }

  function closeModal() {
    if (saving) return;

    setShowModal(false);
    setEditing(null);
    setForm(emptyForm);
    setFormError("");
  }

  async function handleSubmit(e) {
    e.preventDefault();

    if (!form.title.trim() || !form.deadline) {
      setFormError("Project name and deadline are required.");
      return;
    }

    setSaving(true);
    setFormError("");

    try {
      // The browser never sends progress. The server calculates it from the tasks.
      const body = {
        title: form.title.trim(),
        description: form.description,
        deadline: form.deadline,
        status: form.status
      };

      if (editing) {
        await api.put(`/projects/${editing._id}`, body);

        // The manager has its own endpoint, and only the admin may change it.
        const oldManagerId = editing.manager?._id || "";

        if (isAdmin && form.manager !== oldManagerId && form.manager) {
          await api.patch(`/projects/${editing._id}/manager`, {
            managerId: form.manager
          });
        }

        // Team changes have their own endpoints.
        const existing = (editing.teamMembers || []).map((member) =>
          String(member._id)
        );
        const selected = form.teamMembers.map(String);
        const toAdd = selected.filter((id) => !existing.includes(id));
        const toRemove = existing.filter((id) => !selected.includes(id));

        if (toAdd.length > 0) {
          await api.post(`/projects/${editing._id}/members`, {
            userIds: toAdd
          });
        }

        for (const userId of toRemove) {
          await api.delete(`/projects/${editing._id}/members/${userId}`);
        }
      } else {
        await api.post("/projects", {
          ...body,
          teamMembers: form.teamMembers,
          ...(form.manager ? { manager: form.manager } : {})
        });
      }

      setShowModal(false);
      setEditing(null);
      setForm(emptyForm);
      await loadProjects();
    } catch (err) {
      setFormError(err.message || "Could not save the project.");
    } finally {
      setSaving(false);
    }
  }

  async function deleteProject(project) {
    const confirmed = window.confirm(
      `Delete "${project.title}"? All tasks of this project are deleted too.`
    );

    if (!confirmed) return;

    setDeletingId(project._id);

    try {
      await api.delete(`/projects/${project._id}`);
      setProjects((previous) =>
        previous.filter((item) => item._id !== project._id)
      );
      setError("");
    } catch (err) {
      setError(err.message || "Could not delete the project.");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">

        {/* Heading */}
        <div className="flex flex-wrap justify-between items-center gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-800">
              Projects Management
            </h1>
            <p className="text-slate-500 mt-1">
              Create, manage and track your projects.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => loadProjects(true)}
              disabled={refreshing}
              title="Refresh projects"
              className="flex items-center gap-2 border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 px-4 py-3 rounded-lg disabled:opacity-60"
            >
              <RefreshCw
                size={18}
                className={refreshing ? "animate-spin" : ""}
              />
              Refresh
            </button>

            <button
              onClick={openCreateModal}
              className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-5 py-3 rounded-lg"
            >
              <Plus size={20} />
              Create Project
            </button>

          </div>
        </div>

        {/* Error message */}
        {error && (
          <div className="flex items-start gap-3 bg-red-50 border border-red-200 text-red-700 p-4 rounded-xl">
            <AlertTriangle size={20} className="mt-0.5 shrink-0" />
            <div className="flex-1">
              <p className="font-medium">Could not load the projects.</p>
              <p className="text-sm mt-1">{error}</p>
            </div>
            <button
              onClick={() => loadProjects(true)}
              className="text-sm font-semibold underline"
            >
              Try again
            </button>
          </div>
        )}

        {/* Statistics */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">

          <div className="bg-white p-5 rounded-xl border border-slate-200">
            <p className="text-slate-500 text-sm">Total Projects</p>
            <h2 className="text-3xl font-bold mt-2">{totalProjects}</h2>
          </div>

          <div className="bg-white p-5 rounded-xl border border-slate-200">
            <p className="text-slate-500 text-sm">Active Projects</p>
            <h2 className="text-3xl font-bold text-blue-600 mt-2">
              {activeProjects}
            </h2>
          </div>

          <div className="bg-white p-5 rounded-xl border border-slate-200">
            <p className="text-slate-500 text-sm">Completed Projects</p>
            <h2 className="text-3xl font-bold text-green-600 mt-2">
              {completedProjects}
            </h2>
          </div>

        </div>

        {/* Search and Filter */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 flex flex-wrap gap-4 justify-between">

          <div className="flex items-center gap-2 bg-slate-100 px-4 py-3 rounded-lg flex-1 min-w-52">
            <Search size={19} className="text-slate-400" />

            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search projects..."
              className="bg-transparent outline-none w-full text-sm"
            />
          </div>

          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            className="border border-slate-200 rounded-lg px-4 py-3 outline-none"
          >
            <option value="all">All Status</option>
            <option value="active">Active</option>
            <option value="on_hold">On Hold</option>
            <option value="completed">Completed</option>
          </select>

        </div>

        {/* Projects Table */}
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">

          <div className="p-5 border-b border-slate-200">
            <h2 className="font-bold text-lg text-slate-800">
              All Projects
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              {filteredProjects.length} projects found
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left">

              <thead className="bg-slate-50 text-slate-500 text-sm">
                <tr>
                  <th className="p-4">Project</th>
                  <th className="p-4">Manager</th>
                  <th className="p-4">Deadline</th>
                  <th className="p-4">Status</th>
                  <th className="p-4">Progress</th>
                  <th className="p-4">Actions</th>
                </tr>
              </thead>

              <tbody>
                {paginatedProjects.map((project) => {
                  const status = getStatus(project.status);
                  const editable = canManage(project);

                  return (
                    <tr
                      key={project._id}
                      className="border-t border-slate-100 hover:bg-slate-50"
                    >
                      <td className="p-4">
                        <div className="flex items-center gap-3">
                          <div className="p-2 bg-blue-100 text-blue-600 rounded-lg">
                            <FolderKanban size={20} />
                          </div>

                          <div>
                            <p className="font-semibold text-slate-800">
                              {project.title}
                            </p>
                            <p className="text-xs text-slate-400">
                              Project #{String(project._id).slice(-6)}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="p-4 text-slate-600">
                        {project.manager?.fullName || (
                          <span className="text-slate-400">Not assigned</span>
                        )}
                      </td>

                      <td className="p-4 text-slate-600 text-sm">
                        {formatDate(project.deadline)}
                      </td>

                      <td className="p-4">
                        <span
                          className={`px-3 py-1 rounded-full text-xs font-semibold ${status.style}`}
                        >
                          {status.label}
                        </span>
                      </td>

                      <td className="p-4 min-w-40">
                        <div className="flex items-center gap-2">
                          <div className="flex-1 bg-slate-100 h-2 rounded-full">
                            <div
                              className="bg-blue-600 h-2 rounded-full"
                              style={{ width: `${project.progress}%` }}
                            />
                          </div>
                          <span className="text-xs text-slate-600">
                            {project.progress}%
                          </span>
                        </div>
                      </td>

                      <td className="p-4">
                        {editable ? (
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => openEditModal(project)}
                              title="Edit project"
                              className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg"
                            >
                              <Pencil size={18} />
                            </button>

                            {isAdmin && (
                              <button
                                onClick={() => deleteProject(project)}
                                disabled={deletingId === project._id}
                                title="Delete project"
                                className="p-2 text-red-600 hover:bg-red-50 rounded-lg disabled:opacity-50"
                              >
                                <Trash2 size={18} />
                              </button>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">
                            View only
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}

                {loading && (
                  <tr>
                    <td colSpan="6" className="text-center p-10 text-slate-500">
                      Loading projects...
                    </td>
                  </tr>
                )}

                {!loading && filteredProjects.length === 0 && (
                  <tr>
                    <td colSpan="6" className="text-center p-10 text-slate-500">
                      <p>No projects found.</p>
                    </td>
                  </tr>
                )}
              </tbody>

            </table>
          </div>

          {/* Pagination */}
          {filteredProjects.length > itemsPerPage && (
            <div className="flex items-center justify-between p-4 border-t border-slate-200">
              <p className="text-sm text-slate-500">
                Page {safePage} of {totalPages}
              </p>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={safePage === 1}
                  className="px-3 py-1.5 border border-slate-200 rounded-lg text-sm text-slate-600 disabled:opacity-50"
                >
                  Previous
                </button>
                <button
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  disabled={safePage === totalPages}
                  className="px-3 py-1.5 border border-slate-200 rounded-lg text-sm text-slate-600 disabled:opacity-50"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Create and Edit Modal */}
        {showModal && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">

            <div className="bg-white rounded-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">

              <div className="flex justify-between items-center p-5 border-b">
                <h2 className="text-xl font-bold text-slate-800">
                  {editing ? "Edit Project" : "Create Project"}
                </h2>

                <button
                  onClick={closeModal}
                  className="text-slate-500 hover:text-red-500"
                >
                  <X size={22} />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="p-5 space-y-4">

                <div>
                  <label className="block text-sm font-medium mb-2">
                    Project Name
                  </label>
                  <input
                    required
                    value={form.title}
                    onChange={(e) =>
                      setForm({ ...form, title: e.target.value })
                    }
                    placeholder="Enter project name"
                    className="w-full border rounded-lg p-3 outline-blue-500"
                  />
                </div>

                {isAdmin && (
                  <div>
                    <label className="block text-sm font-medium mb-2">
                      Project Manager
                    </label>
                    <select
                      value={form.manager}
                      onChange={(e) =>
                        setForm({ ...form, manager: e.target.value })
                      }
                      className="w-full border rounded-lg p-3 outline-blue-500"
                    >
                      <option value="">Not assigned yet</option>

                      {managers.map((manager) => (
                        <option key={manager._id} value={manager._id}>
                          {manager.fullName}
                        </option>
                      ))}
                    </select>

                    {managers.length === 0 && (
                      <p className="text-xs text-slate-400 mt-2">
                        No active manager exists yet. You can assign one later.
                      </p>
                    )}
                  </div>
                )}

                <div>
                  <label className="block text-sm font-medium mb-2">
                    Description
                  </label>
                  <textarea
                    value={form.description}
                    onChange={(e) =>
                      setForm({ ...form, description: e.target.value })
                    }
                    placeholder="Describe the project"
                    rows="3"
                    className="w-full border rounded-lg p-3 outline-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2">
                    Team Members
                  </label>

                  <div className="border rounded-lg p-3 max-h-40 overflow-y-auto space-y-2">
                    {employees.length === 0 && (
                      <p className="text-xs text-slate-400">
                        No active employees or interns.
                      </p>
                    )}

                    {employees.map((member) => (
                      <label
                        key={member._id}
                        className="flex items-center gap-2 text-sm text-slate-700"
                      >
                        <input
                          type="checkbox"
                          checked={form.teamMembers.includes(member._id)}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              teamMembers: e.target.checked
                                ? [...form.teamMembers, member._id]
                                : form.teamMembers.filter(
                                    (id) => id !== member._id
                                  )
                            })
                          }
                        />
                        <span>{member.fullName}</span>
                        <span className="text-xs text-slate-400">
                          ({member.role})
                        </span>
                      </label>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium mb-2">
                      Deadline
                    </label>
                    <input
                      type="date"
                      required
                      value={form.deadline}
                      onChange={(e) =>
                        setForm({ ...form, deadline: e.target.value })
                      }
                      className="w-full border rounded-lg p-3 outline-blue-500"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-2">
                      Status
                    </label>
                    <select
                      value={form.status}
                      onChange={(e) =>
                        setForm({ ...form, status: e.target.value })
                      }
                      className="w-full border rounded-lg p-3 outline-blue-500"
                    >
                      <option value="active">Active</option>
                      <option value="on_hold">On Hold</option>
                      <option value="completed">Completed</option>
                    </select>
                  </div>
                </div>

                <p className="text-xs text-slate-500 bg-slate-50 rounded-lg p-3">
                  Progress is calculated from the tasks of this project. You
                  cannot type it here.
                </p>

                {formError && (
                  <div className="text-sm text-red-600 bg-red-50 p-3 rounded-lg">
                    <p>{formError}</p>
                    {formError.includes("Upgrade your plan") && (
                      <Link
                        to="/subscriptions"
                        className="inline-block mt-2 font-semibold underline"
                      >
                        View plans
                      </Link>
                    )}
                  </div>
                )}

                <div className="flex justify-end gap-3 pt-4">
                  <button
                    type="button"
                    onClick={closeModal}
                    disabled={saving}
                    className="px-5 py-2.5 border rounded-lg text-slate-600 disabled:opacity-60"
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    disabled={saving}
                    className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg disabled:bg-blue-400"
                  >
                    {saving
                      ? "Saving..."
                      : editing
                      ? "Save Changes"
                      : "Create Project"}
                  </button>
                </div>

              </form>
            </div>
          </div>
        )}

      </div>
    </DashboardLayout>
  );
}
