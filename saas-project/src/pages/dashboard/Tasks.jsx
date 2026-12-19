import { useCallback, useEffect, useState } from "react";
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  X,
  CheckSquare,
  Clock,
  CircleCheck,
  ListTodo,
  RefreshCw,
  AlertTriangle,
  MessageCircle
} from "lucide-react";

import DashboardLayout from "../../layouts/DashboardLayout";
import { useSearchParams } from "react-router-dom";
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
  description: "",
  projectId: "",
  assignedTo: "",
  priority: "medium",
  status: "todo",
  dueDate: ""
};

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

function getStatusLabel(status) {
  if (status === "done") return "Done";
  if (status === "in_progress") return "In Progress";
  return "To Do";
}

function getStatusStyle(status) {
  if (status === "done") {
    return "bg-green-100 text-green-700";
  }

  if (status === "in_progress") {
    return "bg-blue-100 text-blue-700";
  }

  return "bg-slate-100 text-slate-700";
}

function getPriorityStyle(priority) {
  if (priority === "high") {
    return "bg-red-100 text-red-700";
  }

  if (priority === "medium") {
    return "bg-orange-100 text-orange-700";
  }

  return "bg-green-100 text-green-700";
}

function getPriorityLabel(priority) {
  if (priority === "high") return "High";
  if (priority === "medium") return "Medium";
  return "Low";
}

export default function Tasks() {
  const user = readUser();
  const isAdmin = user?.role === "company_admin";
  const isManager = user?.role === "manager";

  const [tasks, setTasks] = useState([]);
  const [projects, setProjects] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;
  const [view, setView] = useState("table");

  // The dashboard "Create Task" button opens this page with ?create=1.
  const [searchParams] = useSearchParams();
  const [showModal, setShowModal] = useState(
    (isAdmin || isManager) && searchParams.get("create") === "1"
  );
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [commentTask, setCommentTask] = useState(null);
  const [comments, setComments] = useState([]);
  const [commentText, setCommentText] = useState("");
  const [commentsLoading, setCommentsLoading] = useState(false);

  // Sync with global topbar search
  const { searchQuery } = useSearch();
  const activeSearch = searchQuery || search;

  // The backend sends only the tasks and projects that this user may see.
  const loadData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);

    try {
      const [taskResult, projectResult] = await Promise.all([
        api.get("/tasks"),
        api.get("/projects")
      ]);

      setTasks(taskResult.tasks || []);
      setProjects(projectResult.projects || []);
      setError("");
    } catch (err) {
      setError(err.message || "Could not load the tasks.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  // Only the admin may open the employee list. It fills the assignee select.
  const loadEmployees = useCallback(async () => {
    if (!isAdmin) return;

    try {
      const result = await api.get("/employees?status=active");
      const staff = (result.employees || []).filter(
        (item) => item.role === "employee" || item.role === "intern"
      );

      setEmployees(staff);
    } catch {
      // The page still works. The manager can assign from the modal errors.
      setEmployees([]);
    }
  }, [isAdmin]);

  // Load once. The small timeout keeps the first state update out of the render.
  useEffect(() => {
    const firstLoad = setTimeout(() => {
      loadData();
      loadEmployees();
    }, 0);

    return () => clearTimeout(firstLoad);
  }, [loadData, loadEmployees]);

  // Admin, or the manager of the task's project, may change the task.
  function canManage(task) {
    if (isAdmin) return true;

    if (!isManager || !task.projectId) return false;

    return String(task.projectId.manager) === String(user?.id);
  }

  // Employees and interns may only change the status of their own tasks.
  function canChangeStatus(task) {
    if (canManage(task)) return true;

    return String(task.assignedTo?._id) === String(user?.id);
  }

  // The assignee must be an active employee or intern.
  // The admin gets the whole company. A manager gets the project team.
  function getAssigneeOptions(projectId) {
    if (isAdmin) return employees;

    const project = projects.find((item) => item._id === projectId);

    return (project?.teamMembers || []).filter(
      (member) => member.role === "employee" || member.role === "intern"
    );
  }

  // Projects where this user may create tasks.
  const projectOptions = projects.filter(
    (project) =>
      isAdmin || (isManager && String(project.manager?._id) === String(user?.id))
  );

  const filteredTasks = tasks.filter((task) => {
    const text = activeSearch.toLowerCase();
    const projectName = task.projectId?.title || "";
    const assignee = task.assignedTo?.fullName || "";

    const matchesSearch =
      task.title.toLowerCase().includes(text) ||
      (task.description || "").toLowerCase().includes(text) ||
      projectName.toLowerCase().includes(text) ||
      assignee.toLowerCase().includes(text);

    const matchesStatus =
      statusFilter === "all" || task.status === statusFilter;

    const matchesPriority =
      priorityFilter === "all" || task.priority === priorityFilter;

    return matchesSearch && matchesStatus && matchesPriority;
  });

  // Reset to the first page when the search or filters change.
  const [prevFilters, setPrevFilters] = useState({
    search: activeSearch,
    status: statusFilter,
    priority: priorityFilter
  });
  if (
    prevFilters.search !== activeSearch ||
    prevFilters.status !== statusFilter ||
    prevFilters.priority !== priorityFilter
  ) {
    setPrevFilters({
      search: activeSearch,
      status: statusFilter,
      priority: priorityFilter
    });
    setCurrentPage(1);
  }

  const totalPages = Math.max(1, Math.ceil(filteredTasks.length / itemsPerPage));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedTasks = filteredTasks.slice(
    (safePage - 1) * itemsPerPage,
    safePage * itemsPerPage
  );

  const todoCount = tasks.filter((task) => task.status === "todo").length;
  const progressCount = tasks.filter(
    (task) => task.status === "in_progress"
  ).length;
  const completedCount = tasks.filter((task) => task.status === "done").length;

  function openCreateModal() {
    const firstProject = projectOptions[0];

    setEditing(null);
    setForm({
      ...emptyForm,
      projectId: firstProject?._id || ""
    });
    setFormError("");
    setShowModal(true);
  }

  function openEditModal(task) {
    setEditing(task);
    setForm({
      title: task.title,
      description: task.description || "",
      projectId: task.projectId?._id || "",
      assignedTo: task.assignedTo?._id || "",
      priority: task.priority,
      status: task.status,
      dueDate: toInputDate(task.dueDate)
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

    if (!form.title.trim() || !form.projectId || !form.assignedTo || !form.dueDate) {
      setFormError("Title, project, employee and deadline are required.");
      return;
    }

    setSaving(true);
    setFormError("");

    try {
      const body = {
        title: form.title.trim(),
        description: form.description,
        projectId: form.projectId,
        assignedTo: form.assignedTo,
        priority: form.priority,
        status: form.status,
        dueDate: form.dueDate
      };

      if (editing) {
        await api.put(`/tasks/${editing._id}`, body);
      } else {
        await api.post("/tasks", body);
      }

      setShowModal(false);
      setEditing(null);
      setForm(emptyForm);
      await loadData();
    } catch (err) {
      setFormError(err.message || "Could not save the task.");
    } finally {
      setSaving(false);
    }
  }

  // The status has its own endpoint. It also recalculates the project progress.
  async function updateStatus(task, newStatus) {
    try {
      const result = await api.patch(`/tasks/${task._id}/status`, {
        status: newStatus
      });

      setTasks((previous) =>
        previous.map((item) =>
          item._id === task._id ? result.task : item
        )
      );
      setError("");
    } catch (err) {
      setError(err.message || "Could not change the task status.");
    }
  }

  async function openComments(task) {
    setCommentTask(task);
    setComments([]);
    setCommentText("");
    setCommentsLoading(true);
    try {
      const result = await api.get(`/comments/task/${task._id}`);
      setComments(result.comments || []);
    } catch (err) {
      setError(err.message || "Could not load comments.");
    } finally {
      setCommentsLoading(false);
    }
  }

  async function submitComment(e) {
    e.preventDefault();
    if (!commentText.trim() || !commentTask) return;
    try {
      const result = await api.post(`/comments/task/${commentTask._id}`, { text: commentText.trim() });
      setComments((prev) => [...prev, result.comment]);
      setCommentText("");
    } catch (err) {
      setError(err.message || "Could not add comment.");
    }
  }

  async function deleteComment(commentId) {
    try {
      await api.delete(`/comments/${commentId}`);
      setComments((prev) => prev.filter((c) => c._id !== commentId));
    } catch (err) {
      setError(err.message || "Could not delete comment.");
    }
  }

  async function deleteTask(task) {
    const confirmed = window.confirm(
      `Delete "${task.title}"? This cannot be undone.`
    );

    if (!confirmed) return;

    setDeletingId(task._id);

    try {
      await api.delete(`/tasks/${task._id}`);
      setTasks((previous) => previous.filter((item) => item._id !== task._id));
      setError("");
      // The project progress changed. Reload the project list too.
      await loadData();
    } catch (err) {
      setError(err.message || "Could not delete the task.");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">

        {/* Page Heading */}
        <div className="flex flex-wrap justify-between items-center gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-800">
              Task Management
            </h1>

            <p className="text-slate-500 mt-1">
              Create, assign and track your team tasks.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => loadData(true)}
              disabled={refreshing}
              title="Refresh tasks"
              className="flex items-center gap-2 border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 px-4 py-3 rounded-lg disabled:opacity-60"
            >
              <RefreshCw
                size={18}
                className={refreshing ? "animate-spin" : ""}
              />
              Refresh
            </button>

            {(isAdmin || isManager) && projectOptions.length > 0 && (
              <button
                onClick={openCreateModal}
                className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-5 py-3 rounded-lg"
              >
                <Plus size={20} />
                Create Task
              </button>
            )}
          </div>
        </div>

        {/* Error message */}
        {error && (
          <div className="flex items-start gap-3 bg-red-50 border border-red-200 text-red-700 p-4 rounded-xl">
            <AlertTriangle size={20} className="mt-0.5 shrink-0" />
            <div className="flex-1">
              <p className="font-medium">Something went wrong.</p>
              <p className="text-sm mt-1">{error}</p>
            </div>
            <button
              onClick={() => loadData(true)}
              className="text-sm font-semibold underline"
            >
              Try again
            </button>
          </div>
        )}

        {/* Statistics Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">

          <div className="bg-white p-5 rounded-xl border border-slate-200">
            <div className="flex justify-between">
              <p className="text-sm text-slate-500">Total Tasks</p>
              <ListTodo className="text-blue-600" size={22} />
            </div>
            <h2 className="text-3xl font-bold mt-3">{tasks.length}</h2>
          </div>

          <div className="bg-white p-5 rounded-xl border border-slate-200">
            <div className="flex justify-between">
              <p className="text-sm text-slate-500">To Do</p>
              <Clock className="text-slate-600" size={22} />
            </div>
            <h2 className="text-3xl font-bold mt-3">{todoCount}</h2>
          </div>

          <div className="bg-white p-5 rounded-xl border border-slate-200">
            <div className="flex justify-between">
              <p className="text-sm text-slate-500">In Progress</p>
              <CheckSquare className="text-blue-600" size={22} />
            </div>
            <h2 className="text-3xl font-bold text-blue-600 mt-3">
              {progressCount}
            </h2>
          </div>

          <div className="bg-white p-5 rounded-xl border border-slate-200">
            <div className="flex justify-between">
              <p className="text-sm text-slate-500">Completed</p>
              <CircleCheck className="text-green-600" size={22} />
            </div>
            <h2 className="text-3xl font-bold text-green-600 mt-3">
              {completedCount}
            </h2>
          </div>

        </div>

        {/* Search and Filters */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 flex flex-wrap gap-4">

          <div className="flex items-center gap-2 bg-slate-100 px-4 py-3 rounded-lg flex-1 min-w-52">
            <Search size={19} className="text-slate-400" />

            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search task, employee or project..."
              className="bg-transparent outline-none w-full text-sm"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="border border-slate-200 rounded-lg px-4 py-3 outline-blue-500"
          >
            <option value="all">All Status</option>
            <option value="todo">To Do</option>
            <option value="in_progress">In Progress</option>
            <option value="done">Done</option>
          </select>

          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="border border-slate-200 rounded-lg px-4 py-3 outline-blue-500"
          >
            <option value="all">All Priorities</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>

          <div className="flex border border-slate-200 rounded-lg overflow-hidden">
            <button
              type="button"
              onClick={() => setView("table")}
              className={`px-4 py-3 text-sm ${view === "table" ? "bg-blue-600 text-white" : "bg-white text-slate-600"}`}
            >
              Table
            </button>
            <button
              type="button"
              onClick={() => setView("kanban")}
              className={`px-4 py-3 text-sm ${view === "kanban" ? "bg-blue-600 text-white" : "bg-white text-slate-600"}`}
            >
              Kanban
            </button>
          </div>

        </div>

        {view === "table" && (
        <>
        {/* Tasks Table */}
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">

          <div className="p-5 border-b border-slate-200">
            <h2 className="text-lg font-bold text-slate-800">
              All Tasks
            </h2>

            <p className="text-sm text-slate-500 mt-1">
              {filteredTasks.length} tasks found
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left">

              <thead className="bg-slate-50 text-slate-500 text-sm">
                <tr>
                  <th className="p-4">Task</th>
                  <th className="p-4">Project</th>
                  <th className="p-4">Assigned To</th>
                  <th className="p-4">Priority</th>
                  <th className="p-4">Deadline</th>
                  <th className="p-4">Status</th>
                  <th className="p-4">Actions</th>
                </tr>
              </thead>

              <tbody>
                {paginatedTasks.map((task) => {
                  const editable = canManage(task);
                  const statusEditable = canChangeStatus(task);

                  return (
                    <tr
                      key={task._id}
                      className="border-t border-slate-100 hover:bg-slate-50"
                    >
                      <td className="p-4">
                        <p className="font-semibold text-slate-800">
                          {task.title}
                        </p>

                        <p className="text-xs text-slate-400 mt-1">
                          Task #{String(task._id).slice(-6)}
                        </p>
                      </td>

                      <td className="p-4 text-sm text-slate-600">
                        {task.projectId?.title || "No project"}
                      </td>

                      <td className="p-4 text-sm text-slate-600">
                        {task.assignedTo?.fullName || "Not assigned"}
                      </td>

                      <td className="p-4">
                        <span
                          className={`px-3 py-1 rounded-full text-xs font-semibold ${getPriorityStyle(task.priority)}`}
                        >
                          {getPriorityLabel(task.priority)}
                        </span>
                      </td>

                      <td className="p-4 text-sm text-slate-600">
                        {formatDate(task.dueDate)}

                        {task.isOverdue && (
                          <span className="ml-2 text-xs font-semibold text-red-600">
                            Late
                          </span>
                        )}
                      </td>

                      <td className="p-4">
                        <select
                          value={task.status}
                          onChange={(e) => updateStatus(task, e.target.value)}
                          disabled={!statusEditable}
                          title={getStatusLabel(task.status)}
                          className={`px-3 py-2 rounded-lg text-xs font-semibold outline-none disabled:cursor-not-allowed ${getStatusStyle(task.status)}`}
                        >
                          <option value="todo" disabled={!editable}>
                            To Do
                          </option>
                          <option value="in_progress">In Progress</option>
                          <option value="done">Done</option>
                        </select>
                      </td>

                      <td className="p-4">
                        <div className="flex items-center gap-1">
                            <button
                              onClick={() => openComments(task)}
                              title="Comments"
                              className="p-2 text-slate-600 hover:bg-slate-100 rounded-lg"
                            >
                              <MessageCircle size={17} />
                            </button>
                        {editable ? (
                          <div className="flex items-center gap-1">
                            <button
                              onClick={() => openEditModal(task)}
                              title="Edit task"
                              className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg"
                            >
                              <Pencil size={17} />
                            </button>

                            <button
                              onClick={() => deleteTask(task)}
                              disabled={deletingId === task._id}
                              title="Delete task"
                              className="p-2 text-red-600 hover:bg-red-50 rounded-lg disabled:opacity-50"
                            >
                              <Trash2 size={17} />
                            </button>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">
                            View only
                          </span>
                        )}
                        </div>
                      </td>
                    </tr>
                  );
                })}

                {loading && (
                  <tr>
                    <td colSpan="7" className="text-center p-10 text-slate-500">
                      Loading tasks...
                    </td>
                  </tr>
                )}

                {!loading && filteredTasks.length === 0 && (
                  <tr>
                    <td colSpan="7" className="text-center p-10 text-slate-500">
                      No tasks found.
                    </td>
                  </tr>
                )}
              </tbody>

            </table>
          </div>

          {/* Pagination */}
          {filteredTasks.length > itemsPerPage && (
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

        </>
        )}

        {view === "kanban" && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {["todo", "in_progress", "done"].map((status) => (
              <div key={status} className="bg-white rounded-xl border border-slate-200 p-4 min-h-[300px]"
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  const taskId = e.dataTransfer.getData("taskId");
                  const task = tasks.find((t) => t._id === taskId);
                  if (task && task.status !== status) updateStatus(task, status);
                }}
              >
                <h3 className="font-bold text-slate-800 mb-3">{getStatusLabel(status)}</h3>
                <div className="space-y-3">
                  {filteredTasks.filter((t) => t.status === status).map((task) => (
                    <div
                      key={task._id}
                      draggable
                      onDragStart={(e) => e.dataTransfer.setData("taskId", task._id)}
                      className="border border-slate-200 rounded-lg p-3 bg-slate-50 cursor-move"
                    >
                      <p className="font-semibold text-sm text-slate-800">{task.title}</p>
                      <p className="text-xs text-slate-500 mt-1">{task.projectId?.title}</p>
                      <p className="text-xs text-slate-400 mt-1">{task.assignedTo?.fullName}</p>
                      <span className={`inline-block mt-2 px-2 py-0.5 rounded-full text-xs ${getPriorityStyle(task.priority)}`}>{getPriorityLabel(task.priority)}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Create and Edit Modal */}
        {showModal && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">

            <div className="bg-white rounded-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">

              <div className="flex justify-between items-center p-5 border-b">
                <h2 className="text-xl font-bold text-slate-800">
                  {editing ? "Edit Task" : "Create New Task"}
                </h2>

                <button
                  type="button"
                  onClick={closeModal}
                  className="text-slate-500 hover:text-red-500"
                >
                  <X size={22} />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="p-5 space-y-4">

                <div>
                  <label className="block text-sm font-medium mb-2">
                    Task Title
                  </label>

                  <input
                    required
                    value={form.title}
                    onChange={(e) =>
                      setForm({ ...form, title: e.target.value })
                    }
                    placeholder="Enter task title"
                    className="w-full border rounded-lg p-3 outline-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2">
                    Description
                  </label>

                  <textarea
                    rows="3"
                    value={form.description}
                    onChange={(e) =>
                      setForm({ ...form, description: e.target.value })
                    }
                    placeholder="Describe the task"
                    className="w-full border rounded-lg p-3 outline-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2">
                    Select Project
                  </label>

                  <select
                    required
                    value={form.projectId}
                    disabled={Boolean(editing)}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        projectId: e.target.value,
                        assignedTo: isAdmin ? form.assignedTo : ""
                      })
                    }
                    className="w-full border rounded-lg p-3 outline-blue-500 disabled:bg-slate-50 disabled:text-slate-500"
                  >
                    <option value="">Choose a project</option>

                    {projectOptions.map((project) => (
                      <option key={project._id} value={project._id}>
                        {project.title}
                      </option>
                    ))}
                  </select>

                  {editing && (
                    <p className="text-xs text-slate-400 mt-2">
                      You cannot move the task to another project here.
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2">
                    Assign Employee
                  </label>

                  <select
                    required
                    value={form.assignedTo}
                    onChange={(e) =>
                      setForm({ ...form, assignedTo: e.target.value })
                    }
                    className="w-full border rounded-lg p-3 outline-blue-500"
                  >
                    <option value="">Choose an employee</option>

                    {getAssigneeOptions(form.projectId).map((member) => (
                      <option key={member._id} value={member._id}>
                        {member.fullName}
                      </option>
                    ))}
                  </select>

                  {getAssigneeOptions(form.projectId).length === 0 && (
                    <p className="text-xs text-slate-400 mt-2">
                      This project has no active employee or intern. Add one to
                      the project team first.
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">

                  <div>
                    <label className="block text-sm font-medium mb-2">
                      Priority
                    </label>

                    <select
                      value={form.priority}
                      onChange={(e) =>
                        setForm({ ...form, priority: e.target.value })
                      }
                      className="w-full border rounded-lg p-3 outline-blue-500"
                    >
                      <option value="low">Low</option>
                      <option value="medium">Medium</option>
                      <option value="high">High</option>
                    </select>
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
                      <option value="todo">To Do</option>
                      <option value="in_progress">In Progress</option>
                      <option value="done">Done</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-2">
                      Deadline
                    </label>

                    <input
                      required
                      type="date"
                      value={form.dueDate}
                      onChange={(e) =>
                        setForm({ ...form, dueDate: e.target.value })
                      }
                      className="w-full border rounded-lg p-3 outline-blue-500"
                    />
                  </div>

                </div>

                {formError && (
                  <p className="text-sm text-red-600 bg-red-50 p-3 rounded-lg">
                    {formError}
                  </p>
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
                      : "Create Task"}
                  </button>
                </div>

              </form>
            </div>
          </div>
        )}

      {/* Comments Modal */}
      {commentTask && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl w-full max-w-lg max-h-[80vh] flex flex-col">
            <div className="flex justify-between items-center p-5 border-b">
              <h2 className="text-xl font-bold text-slate-800">Comments: {commentTask.title}</h2>
              <button type="button" onClick={() => setCommentTask(null)} className="text-slate-500 hover:text-red-500">
                <X size={22} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5 space-y-3">
              {commentsLoading && <p className="text-slate-500">Loading...</p>}
              {!commentsLoading && comments.length === 0 && (
                <p className="text-slate-500">No comments yet.</p>
              )}
              {comments.map((c) => (
                <div key={c._id} className="border border-slate-200 rounded-lg p-3">
                  <div className="flex justify-between items-start">
                    <p className="text-sm font-semibold text-slate-800">{c.author?.fullName || "User"}</p>
                    <button onClick={() => deleteComment(c._id)} className="text-xs text-red-600">Delete</button>
                  </div>
                  <p className="text-sm text-slate-600 mt-1">{c.text}</p>
                  <p className="text-xs text-slate-400 mt-1">{new Date(c.createdAt).toLocaleString()}</p>
                </div>
              ))}
            </div>
            <form onSubmit={submitComment} className="p-5 border-t flex gap-2">
              <input
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="Write a comment..."
                className="flex-1 border rounded-lg p-3 outline-blue-500"
              />
              <button type="submit" className="bg-blue-600 text-white px-4 py-2 rounded-lg">Send</button>
            </form>
          </div>
        </div>
      )}

      </div>
    </DashboardLayout>
  );
}
