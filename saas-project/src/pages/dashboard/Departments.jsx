import { useCallback, useEffect, useState } from "react";
import { Plus, Trash2, X } from "lucide-react";

import DashboardLayout from "../../layouts/DashboardLayout";
import api from "../../services/api";

export default function Departments() {
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({ name: "", description: "" });
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const result = await api.get("/departments");
      setDepartments(result.departments || []);
      setError("");
    } catch (err) {
      setError(err.message || "Failed to load departments.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(load, 0);
    return () => clearTimeout(t);
  }, [load]);

  async function handleCreate(e) {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post("/departments", form);
      setShowModal(false);
      setForm({ name: "", description: "" });
      await load();
    } catch (err) {
      setError(err.message || "Failed to create department.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id) {
    if (!window.confirm("Delete this department?")) return;
    try {
      await api.delete(`/departments/${id}`);
      await load();
    } catch (err) {
      setError(err.message || "Failed to delete department.");
    }
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-2xl font-bold text-slate-800">Departments</h1>
            <p className="text-slate-500 mt-1">Organize your company into departments.</p>
          </div>
          <button
            onClick={() => setShowModal(true)}
            className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-5 py-3 rounded-lg"
          >
            <Plus size={20} /> Add Department
          </button>
        </div>

        {error && <p className="text-red-600 bg-red-50 p-3 rounded-lg">{error}</p>}

        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <table className="w-full text-left">
            <thead className="bg-slate-50 text-slate-500 text-sm">
              <tr>
                <th className="p-4">Name</th>
                <th className="p-4">Description</th>
                <th className="p-4">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr><td colSpan="3" className="text-center p-10 text-slate-500">Loading...</td></tr>
              )}
              {!loading && departments.length === 0 && (
                <tr><td colSpan="3" className="text-center p-10 text-slate-500">No departments yet.</td></tr>
              )}
              {departments.map((d) => (
                <tr key={d._id} className="border-t border-slate-100">
                  <td className="p-4 font-semibold text-slate-800">{d.name}</td>
                  <td className="p-4 text-sm text-slate-600">{d.description || "-"}</td>
                  <td className="p-4">
                    <button onClick={() => handleDelete(d._id)} className="p-2 text-red-600 hover:bg-red-50 rounded-lg">
                      <Trash2 size={17} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {showModal && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-xl w-full max-w-md">
              <div className="flex justify-between items-center p-5 border-b">
                <h2 className="text-xl font-bold text-slate-800">New Department</h2>
                <button type="button" onClick={() => setShowModal(false)} className="text-slate-500 hover:text-red-500">
                  <X size={22} />
                </button>
              </div>
              <form onSubmit={handleCreate} className="p-5 space-y-4">
                <div>
                  <label className="block text-sm font-medium mb-2">Name</label>
                  <input
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full border rounded-lg p-3 outline-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">Description</label>
                  <textarea
                    rows="3"
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    className="w-full border rounded-lg p-3 outline-blue-500"
                  />
                </div>
                <div className="flex justify-end gap-3 pt-2">
                  <button type="button" onClick={() => setShowModal(false)} className="px-5 py-2.5 border rounded-lg text-slate-600">Cancel</button>
                  <button type="submit" disabled={saving} className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg disabled:bg-blue-400">
                    {saving ? "Saving..." : "Create"}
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