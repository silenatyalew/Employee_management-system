import { useCallback, useEffect, useState } from "react";

import DashboardLayout from "../../layouts/DashboardLayout";
import api from "../../services/api";

export default function SuperAdminDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const result = await api.get("/super-admin/overview");
      setData(result);
      setError("");
    } catch (err) {
      setError(err.message || "Failed to load platform overview.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(load, 0);
    return () => clearTimeout(t);
  }, [load]);

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Platform Overview</h1>
          <p className="text-slate-500 mt-1">Super admin view of all companies.</p>
        </div>

        {error && <p className="text-red-600 bg-red-50 p-3 rounded-lg">{error}</p>}

        {loading && <p className="text-slate-500">Loading...</p>}

        {data && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-5">
              {[
                { label: "Companies", value: data.stats.companies },
                { label: "Users", value: data.stats.users },
                { label: "Projects", value: data.stats.projects },
                { label: "Tasks", value: data.stats.tasks },
                { label: "Active Subscriptions", value: data.stats.activeSubscriptions },
              ].map((item) => (
                <div key={item.label} className="bg-white p-5 rounded-xl border border-slate-200">
                  <p className="text-sm text-slate-500">{item.label}</p>
                  <h2 className="text-3xl font-bold mt-3">{item.value}</h2>
                </div>
              ))}
            </div>

            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
              <div className="p-5 border-b border-slate-200">
                <h2 className="text-lg font-bold text-slate-800">Companies</h2>
              </div>
              <table className="w-full text-left">
                <thead className="bg-slate-50 text-slate-500 text-sm">
                  <tr>
                    <th className="p-4">Name</th>
                    <th className="p-4">Plan</th>
                    <th className="p-4">Status</th>
                    <th className="p-4">Created</th>
                  </tr>
                </thead>
                <tbody>
                  {(data.companies || []).map((c) => (
                    <tr key={c._id} className="border-t border-slate-100">
                      <td className="p-4 font-semibold text-slate-800">{c.companyName}</td>
                      <td className="p-4 text-sm text-slate-600">{c.subscriptionPlan}</td>
                      <td className="p-4 text-sm text-slate-600">{c.status}</td>
                      <td className="p-4 text-sm text-slate-600">{new Date(c.createdAt).toLocaleDateString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </DashboardLayout>
  );
}