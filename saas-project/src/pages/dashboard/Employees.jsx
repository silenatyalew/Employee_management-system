import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  X,
  Users,
  Mail,
  UserCheck,
  UserX,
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
  fullName: "",
  email: "",
  password: "",
  role: "employee"
};

function getRoleLabel(role) {
  if (role === "company_admin") return "Company Admin";
  if (role === "manager") return "Manager";
  if (role === "intern") return "Intern";
  return "Employee";
}

function getInitials(name) {
  return String(name || "?")
    .split(" ")
    .filter(Boolean)
    .map((word) => word[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export default function Employees() {
  const user = readUser();
  const isAdmin = user?.role === "company_admin";

  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  // The dashboard "Create Employee" button opens this page with ?create=1.
  const [searchParams] = useSearchParams();
  const [showModal, setShowModal] = useState(
    isAdmin && searchParams.get("create") === "1"
  );
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState(null);

  // Sync with global topbar search
  const { searchQuery } = useSearch();
  const activeSearch = searchQuery || search;

  // The API sends only the users of this user's company.
  const loadEmployees = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);

    try {
      const result = await api.get("/employees");
      setEmployees(result.employees || []);
      setError("");
    } catch (err) {
      setError(err.message || "Could not load the employees.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  // Load once. The small timeout keeps the first state update out of the render.
  useEffect(() => {
    const firstLoad = setTimeout(() => loadEmployees(), 0);

    return () => clearTimeout(firstLoad);
  }, [loadEmployees]);

  const filteredEmployees = employees.filter((employee) => {
    const text = activeSearch.toLowerCase();

    const matchesSearch =
      employee.fullName.toLowerCase().includes(text) ||
      employee.email.toLowerCase().includes(text);

    const matchesRole =
      roleFilter === "all" || employee.role === roleFilter;

    const matchesStatus =
      statusFilter === "all" || employee.status === statusFilter;

    return matchesSearch && matchesRole && matchesStatus;
  });

  // Reset to the first page when the search or filters change.
  const [prevFilters, setPrevFilters] = useState({
    search: activeSearch,
    role: roleFilter,
    status: statusFilter
  });
  if (
    prevFilters.search !== activeSearch ||
    prevFilters.role !== roleFilter ||
    prevFilters.status !== statusFilter
  ) {
    setPrevFilters({
      search: activeSearch,
      role: roleFilter,
      status: statusFilter
    });
    setCurrentPage(1);
  }

  const totalPages = Math.max(1, Math.ceil(filteredEmployees.length / itemsPerPage));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedEmployees = filteredEmployees.slice(
    (safePage - 1) * itemsPerPage,
    safePage * itemsPerPage
  );

  const activeCount = employees.filter(
    (employee) => employee.status === "active"
  ).length;

  const inactiveCount = employees.filter(
    (employee) => employee.status === "inactive"
  ).length;

  // The admin account cannot be deactivated, and no one may lock themselves out.
  function canChangeStatus(employee) {
    if (!isAdmin) return false;
    if (employee.role === "company_admin") return false;

    return String(employee._id) !== String(user?.id);
  }

  // Only a company admin may delete, and never their own or the admin account.
  function canDelete(employee) {
    if (user?.role !== "company_admin") return false;
    if (employee.role === "company_admin") return false;

    return String(employee._id) !== String(user?.id);
  }

  async function deleteEmployee(employee) {
    const confirmed = window.confirm(
      `Delete ${employee.fullName}? This cannot be undone.`
    );

    if (!confirmed) return;

    setBusyId(employee._id);

    try {
      await api.delete(`/employees/${employee._id}`);

      setEmployees((previous) =>
        previous.filter((item) => item._id !== employee._id)
      );
      setError("");
    } catch (err) {
      setError(err.message || "Could not delete the employee.");
    } finally {
      setBusyId(null);
    }
  }

  function openCreateModal() {
    setEditing(null);
    setForm(emptyForm);
    setFormError("");
    setShowModal(true);
  }

  function openEditModal(employee) {
    setEditing(employee);
    setForm({
      fullName: employee.fullName,
      email: employee.email,
      password: "",
      role: employee.role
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

    if (!form.fullName.trim() || !form.email.trim()) {
      setFormError("Full name and email are required.");
      return;
    }

    if (!editing && form.password.length < 8) {
      setFormError("The password must contain at least 8 characters.");
      return;
    }

    setSaving(true);
    setFormError("");

    try {
      if (editing) {
        const body = {
          fullName: form.fullName.trim(),
          email: form.email.trim()
        };

        // The admin role cannot be changed, and a user cannot change their own role.
        const isAdminAccount = editing.role === "company_admin";

        if (!isAdminAccount) {
          body.role = form.role;
        }

        if (form.password) {
          body.password = form.password;
        }

        await api.put(`/employees/${editing._id}`, body);
      } else {
        await api.post("/employees", {
          fullName: form.fullName.trim(),
          email: form.email.trim(),
          password: form.password,
          role: form.role
        });
      }

      setShowModal(false);
      setEditing(null);
      setForm(emptyForm);
      await loadEmployees();
    } catch (err) {
      setFormError(err.message || "Could not save the employee.");
    } finally {
      setSaving(false);
    }
  }

  // Activate or deactivate an account. The user is not deleted.
  async function toggleStatus(employee) {
    const nextStatus = employee.status === "active" ? "inactive" : "active";

    const confirmed = window.confirm(
      nextStatus === "inactive"
        ? `Deactivate ${employee.fullName}? This user can no longer log in.`
        : `Activate ${employee.fullName}? This user can log in again.`
    );

    if (!confirmed) return;

    setBusyId(employee._id);

    try {
      const result = await api.patch(`/employees/${employee._id}/status`, {
        status: nextStatus
      });

      setEmployees((previous) =>
        previous.map((item) =>
          item._id === employee._id ? result.employee : item
        )
      );
      setError("");
    } catch (err) {
      setError(err.message || "Could not change the account status.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">

        {/* Page Heading */}
        <div className="flex flex-wrap justify-between items-center gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-800">
              Employee Management
            </h1>
            <p className="text-slate-500 mt-1">
              {isAdmin
                ? "Manage employees and account status."
                : "View your company team."}
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => loadEmployees(true)}
              disabled={refreshing}
              title="Refresh employees"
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
              Add Employee
            </button>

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
              onClick={() => loadEmployees(true)}
              className="text-sm font-semibold underline"
            >
              Try again
            </button>
          </div>
        )}

        {/* Statistics */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">

          <div className="bg-white p-5 rounded-xl border border-slate-200">
            <div className="flex justify-between items-center">
              <p className="text-slate-500 text-sm">Total Employees</p>
              <Users className="text-blue-600" size={22} />
            </div>
            <h2 className="text-3xl font-bold mt-3">{employees.length}</h2>
          </div>

          <div className="bg-white p-5 rounded-xl border border-slate-200">
            <div className="flex justify-between items-center">
              <p className="text-slate-500 text-sm">Active Employees</p>
              <UserCheck className="text-green-600" size={22} />
            </div>
            <h2 className="text-3xl font-bold text-green-600 mt-3">
              {activeCount}
            </h2>
          </div>

          <div className="bg-white p-5 rounded-xl border border-slate-200">
            <div className="flex justify-between items-center">
              <p className="text-slate-500 text-sm">Inactive Employees</p>
              <UserX className="text-red-600" size={22} />
            </div>
            <h2 className="text-3xl font-bold text-red-600 mt-3">
              {inactiveCount}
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
              placeholder="Search by name or email..."
              className="bg-transparent outline-none w-full text-sm"
            />
          </div>

          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="border border-slate-200 rounded-lg px-4 py-3 outline-blue-500"
          >
            <option value="all">All Roles</option>
            <option value="company_admin">Company Admin</option>
            <option value="manager">Manager</option>
            <option value="employee">Employee</option>
            <option value="intern">Intern</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="border border-slate-200 rounded-lg px-4 py-3 outline-blue-500"
          >
            <option value="all">All Status</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>

        </div>

        {/* Employee Table */}
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">

          <div className="p-5 border-b border-slate-200">
            <h2 className="text-lg font-bold text-slate-800">
              All Employees
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              {filteredEmployees.length} employees found
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left">

              <thead className="bg-slate-50 text-slate-500 text-sm">
                <tr>
                  <th className="p-4">Employee</th>
                  <th className="p-4">Contact</th>
                  <th className="p-4">Role</th>
                  <th className="p-4">Status</th>
                  <th className="p-4">Actions</th>
                </tr>
              </thead>

              <tbody>
                {paginatedEmployees.map((employee) => (
                  <tr
                    key={employee._id}
                    className="border-t border-slate-100 hover:bg-slate-50"
                  >
                    <td className="p-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center font-bold">
                          {getInitials(employee.fullName)}
                        </div>

                        <div>
                          <p className="font-semibold text-slate-800">
                            {employee.fullName}
                          </p>
                          <p className="text-xs text-slate-400">
                            ID: EMP-{String(employee._id).slice(-6)}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="p-4">
                      <p className="flex items-center gap-2 text-sm text-slate-700">
                        <Mail size={14} />
                        {employee.email}
                      </p>
                    </td>

                    <td className="p-4 text-slate-600 text-sm">
                      {getRoleLabel(employee.role)}
                    </td>

                    <td className="p-4">
                      <span
                        className={`px-3 py-1 rounded-full text-xs font-semibold ${
                          employee.status === "active"
                            ? "bg-green-100 text-green-700"
                            : "bg-red-100 text-red-700"
                        }`}
                      >
                        {employee.status === "active" ? "Active" : "Inactive"}
                      </span>
                    </td>

                    <td className="p-4">
                      {!isAdmin ? (
                        <span className="text-xs text-slate-400">View only</span>
                      ) : (
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => openEditModal(employee)}
                          title="Edit employee"
                          className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg"
                        >
                          <Pencil size={17} />
                        </button>

                        <button
                          onClick={() => toggleStatus(employee)}
                          disabled={
                            !canChangeStatus(employee) ||
                            busyId === employee._id
                          }
                          title={
                            canChangeStatus(employee)
                              ? "Change status"
                              : "This account cannot be changed here"
                          }
                          className="p-2 text-orange-600 hover:bg-orange-50 rounded-lg disabled:text-slate-300 disabled:hover:bg-transparent"
                        >
                          {employee.status === "active" ? (
                            <UserX size={17} />
                          ) : (
                            <UserCheck size={17} />
                          )}
                        </button>

                        <button
                          onClick={() => deleteEmployee(employee)}
                          disabled={!canDelete(employee) || busyId === employee._id}
                          title={
                            canDelete(employee)
                              ? "Delete employee"
                              : "This account cannot be deleted"
                          }
                          className="p-2 text-red-600 hover:bg-red-50 rounded-lg disabled:text-slate-300 disabled:hover:bg-transparent"
                        >
                          <Trash2 size={17} />
                        </button>
                      </div>
                      )}
                    </td>
                  </tr>
                ))}

                {loading && (
                  <tr>
                    <td colSpan="5" className="text-center p-10 text-slate-500">
                      Loading employees...
                    </td>
                  </tr>
                )}

                {!loading && filteredEmployees.length === 0 && (
                  <tr>
                    <td colSpan="5" className="text-center p-10 text-slate-500">
                      No employees found.
                    </td>
                  </tr>
                )}
              </tbody>

            </table>
          </div>

          {/* Pagination */}
          {filteredEmployees.length > itemsPerPage && (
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

        {/* Add and Edit Modal */}
        {showModal && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">

            <div className="bg-white rounded-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">

              <div className="flex justify-between items-center p-5 border-b">
                <h2 className="text-xl font-bold text-slate-800">
                  {editing ? "Edit Employee" : "Add New Employee"}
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
                    Full Name
                  </label>
                  <input
                    required
                    value={form.fullName}
                    onChange={(e) =>
                      setForm({ ...form, fullName: e.target.value })
                    }
                    placeholder="Enter full name"
                    className="w-full border rounded-lg p-3 outline-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2">
                    Email Address
                  </label>
                  <input
                    required
                    type="email"
                    value={form.email}
                    onChange={(e) =>
                      setForm({ ...form, email: e.target.value })
                    }
                    placeholder="example@gmail.com"
                    className="w-full border rounded-lg p-3 outline-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2">
                    {editing ? "New Password (optional)" : "Password"}
                  </label>
                  <input
                    required={!editing}
                    type="password"
                    minLength={8}
                    value={form.password}
                    onChange={(e) =>
                      setForm({ ...form, password: e.target.value })
                    }
                    placeholder={
                      editing
                        ? "Leave empty to keep the old password"
                        : "At least 8 characters"
                    }
                    className="w-full border rounded-lg p-3 outline-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2">
                    Role
                  </label>

                  {editing && editing.role === "company_admin" ? (
                    <p className="text-sm text-slate-600 bg-slate-50 rounded-lg p-3">
                      This is the company admin. The role cannot be changed.
                    </p>
                  ) : (
                    <select
                      value={form.role}
                      onChange={(e) =>
                        setForm({ ...form, role: e.target.value })
                      }
                      className="w-full border rounded-lg p-3 outline-blue-500"
                    >
                      <option value="employee">Employee</option>
                      <option value="manager">Manager</option>
                      <option value="intern">Intern</option>
                    </select>
                  )}
                </div>

                <p className="text-xs text-slate-500 bg-slate-50 rounded-lg p-3">
                  Use the status button in the table to activate or deactivate
                  an account. It is not deleted.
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
                      : "Add Employee"}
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
