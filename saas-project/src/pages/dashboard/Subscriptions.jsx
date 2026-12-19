import { useCallback, useEffect, useState } from "react";
import {
  CreditCard,
  CheckCircle,
  Clock,
  AlertTriangle,
  RefreshCw,
  Users,
  FolderKanban,
  HardDrive,
  X,
  Crown,
  ArrowRight,
  Sparkles,
  XCircle,
  Zap,
} from "lucide-react";

import DashboardLayout from "../../layouts/DashboardLayout";
import api from "../../services/api";
import useSessionUser from "../../hooks/useSessionUser";

const PLAN_ICONS = {
  Free: Sparkles,
  Basic: Zap,
  Professional: Crown,
  Enterprise: CreditCard,
};

function formatDate(value) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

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
  if (status === "paid") {
    return { label: "Paid", style: "bg-green-100 text-green-700" };
  }
  if (status === "failed") {
    return { label: "Failed", style: "bg-red-100 text-red-700" };
  }
  if (status === "refunded") {
    return { label: "Refunded", style: "bg-purple-100 text-purple-700" };
  }
  if (status === "cancelled") {
    return { label: "Cancelled", style: "bg-slate-200 text-slate-700" };
  }
  return { label: "Pending", style: "bg-orange-100 text-orange-700" };
}

function money(value) {
  return `$${Number(value || 0).toFixed(2)}`;
}

export default function Subscriptions() {
  const user = useSessionUser();
  const isAdmin = user?.role === "company_admin";

  const [tab, setTab] = useState("overview");
  const [cycle, setCycle] = useState("monthly");

  const [overview, setOverview] = useState(null);
  const [plans, setPlans] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [provider, setProvider] = useState("manual");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [busyId, setBusyId] = useState("");
  const [cancelling, setCancelling] = useState(false);

  // Plan confirm modal
  const [selected, setSelected] = useState(null);
  const [useTrial, setUseTrial] = useState(false);
  const [modalError, setModalError] = useState("");
  const [saving, setSaving] = useState(false);

  // Payment modal
  const [paymentModal, setPaymentModal] = useState(null);
  const [confirming, setConfirming] = useState(false);
  const [paymentError, setPaymentError] = useState("");

  const loadAll = useCallback(async () => {
    try {
      const [overviewResult, plansResult, invoicesResult] = await Promise.all([
        api.get("/subscriptions/overview"),
        api.get("/plans"),
        api.get("/subscriptions/invoices"),
      ]);

      setOverview(overviewResult);
      setPlans(plansResult.plans || []);
      setInvoices(invoicesResult.invoices || []);
      setProvider(invoicesResult.paymentProvider || overviewResult.paymentProvider || "manual");
      setError("");
    } catch (err) {
      setError(err.message || "Could not load the subscription data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const firstLoad = setTimeout(() => loadAll(), 0);
    return () => clearTimeout(firstLoad);
  }, [loadAll]);

  const current = overview?.current || null;
  const isLive = overview?.isLive === true;
  const usage = overview?.usage || {
    employees: { used: 0, limit: null },
    projects: { used: 0, limit: null },
  };
  const effectivePlan = overview?.effectivePlan || null;

  function getPlanAction(plan) {
    if (!isLive || !current) {
      return { type: "subscribe", label: "Subscribe" };
    }

    const samePlan = String(current.planId) === String(plan._id);

    if (samePlan && current.billing === cycle) {
      return { type: "current", label: "Current plan" };
    }

    if (samePlan) {
      return { type: "change", label: `Switch to ${cycle}` };
    }

    const oldRate =
      current.billing === "yearly" ? current.amount / 12 : current.amount;
    const newRate =
      cycle === "yearly" ? plan.yearlyPrice / 12 : plan.monthlyPrice;

    if (newRate > oldRate) return { type: "upgrade", label: "Upgrade" };
    if (newRate < oldRate) return { type: "downgrade", label: "Downgrade" };
    return { type: "change", label: "Change plan" };
  }

  function openPlanModal(plan, action) {
    if (action.type === "current") return;

    setSelected({ plan, action });
    setUseTrial(false);
    setModalError("");
    setNotice("");
  }

  async function confirmPlan() {
    if (!selected) return;

    const { plan, action } = selected;
    const isFreePlan =
      Number(plan.monthlyPrice) === 0 && Number(plan.yearlyPrice) === 0;
    const planBilling = isFreePlan ? "monthly" : cycle;

    setSaving(true);
    setModalError("");

    try {
      let result;

      if (action.type === "subscribe") {
        result = await api.post("/subscriptions/subscribe", {
          planId: plan._id,
          billing: planBilling,
          trialDays: useTrial && !isFreePlan ? 14 : 0,
        });
      } else {
        result = await api.patch("/subscriptions/plan", {
          planId: plan._id,
          billing: planBilling,
        });
      }

      setSelected(null);
      setNotice(result.message || "Subscription updated.");
      await loadAll();

      if (result.payment && result.invoice) {
        setPaymentError("");
        setPaymentModal({ invoice: result.invoice, payment: result.payment });
      }
    } catch (err) {
      setModalError(err.message || "Could not change the plan.");
    } finally {
      setSaving(false);
    }
  }

  async function cancelSubscription() {
    const confirmed = window.confirm(
      "Cancel your subscription? Your company will return to the Free plan limits."
    );

    if (!confirmed) return;

    setCancelling(true);
    setNotice("");
    setError("");

    try {
      const result = await api.post("/subscriptions/cancel", {});
      setNotice(result.message || "Subscription cancelled.");
      await loadAll();
    } catch (err) {
      setError(err.message || "Could not cancel the subscription.");
    } finally {
      setCancelling(false);
    }
  }

  async function startPayment(invoice) {
    setBusyId(invoice._id);
    setNotice("");
    setPaymentError("");

    try {
      const result = await api.post(`/subscriptions/invoices/${invoice._id}/pay`, {});
      setPaymentModal({ invoice: result.invoice, payment: result.payment });
      await loadAll();
    } catch (err) {
      setError(err.message || "Could not start the payment.");
    } finally {
      setBusyId("");
    }
  }

  async function confirmPayment() {
    if (!paymentModal) return;

    setConfirming(true);
    setPaymentError("");

    try {
      const result = await api.post(
        `/subscriptions/invoices/${paymentModal.invoice._id}/confirm`,
        {}
      );
      setPaymentModal(null);
      setNotice(result.message || "Payment confirmed.");
      await loadAll();
    } catch (err) {
      setPaymentError(err.message || "Could not confirm the payment.");
    } finally {
      setConfirming(false);
    }
  }

  function usagePercent(item) {
    if (!item.limit) return 0;
    return Math.min(100, Math.round((item.used / item.limit) * 100));
  }

  const employeeFull =
    usage.employees.limit && usage.employees.used >= usage.employees.limit;
  const projectFull =
    usage.projects.limit && usage.projects.used >= usage.projects.limit;

  return (
    <DashboardLayout>
      <div className="space-y-6">

        {/* Heading */}
        <div className="flex flex-wrap justify-between items-center gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-800">
              Subscription &amp; Billing
            </h1>
            <p className="text-slate-500 mt-1">
              Manage your plan, usage, invoices and payments.
            </p>
          </div>

          <div className="flex items-center gap-3">
            {current && (
              <span
                className={`px-3 py-1 rounded-full text-xs font-semibold ${
                  getSubscriptionBadge(current.status).style
                }`}
              >
                {current.planName} · {getSubscriptionBadge(current.status).label}
              </span>
            )}

            <button
              type="button"
              onClick={() => loadAll()}
              className="flex items-center gap-2 border border-slate-200 bg-white hover:bg-slate-50 px-4 py-2.5 rounded-lg text-sm text-slate-600"
            >
              <RefreshCw size={16} />
              Refresh
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-slate-200">
          {[
            { id: "overview", label: "Overview" },
            { id: "plans", label: "Plans" },
            { id: "billing", label: "Billing History" },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition ${
                tab === item.id
                  ? "border-blue-600 text-blue-600"
                  : "border-transparent text-slate-500 hover:text-slate-700"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {!isAdmin && (
          <div className="bg-blue-50 border border-blue-100 text-blue-800 rounded-lg p-4 text-sm">
            You can view the plan and the invoices. Only the company admin can
            change the plan or make a payment.
          </div>
        )}

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg p-4 flex items-center gap-3">
            <AlertTriangle size={20} />
            <span className="flex-1">{error}</span>
            <button
              type="button"
              onClick={() => loadAll()}
              className="flex items-center gap-1 text-sm font-medium hover:underline"
            >
              <RefreshCw size={16} />
              Retry
            </button>
          </div>
        )}

        {notice && (
          <div className="bg-green-50 border border-green-200 text-green-700 rounded-lg p-4 flex items-center gap-3">
            <CheckCircle size={20} />
            <span className="flex-1">{notice}</span>
            <button
              type="button"
              onClick={() => setNotice("")}
              className="text-green-700 hover:text-green-900"
            >
              <X size={18} />
            </button>
          </div>
        )}

        {loading ? (
          <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-slate-500">
            Loading subscription details...
          </div>
        ) : (
          <>
            {/* ---------------- OVERVIEW ---------------- */}
            {tab === "overview" && (
              <div className="space-y-5">

                {(employeeFull || projectFull) && (
                  <div className="bg-orange-50 border border-orange-200 text-orange-800 rounded-lg p-4 flex flex-wrap items-center gap-3">
                    <AlertTriangle size={20} />
                    <span className="flex-1">
                      You reached a plan limit
                      {employeeFull
                        ? ` for employees (${usage.employees.used}/${usage.employees.limit})`
                        : ""}
                      {employeeFull && projectFull ? " and" : ""}
                      {projectFull
                        ? ` for projects (${usage.projects.used}/${usage.projects.limit})`
                        : ""}
                      . Upgrade your plan to add more.
                    </span>
                    <button
                      type="button"
                      onClick={() => setTab("plans")}
                      className="bg-orange-600 hover:bg-orange-700 text-white px-4 py-2 rounded-lg text-sm font-medium"
                    >
                      View plans
                    </button>
                  </div>
                )}

                <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">

                  {/* Current subscription */}
                  <div className="bg-white rounded-xl border border-slate-200 p-6">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="p-3 bg-blue-100 text-blue-600 rounded-lg">
                          <CreditCard size={22} />
                        </div>
                        <div>
                          <p className="text-sm text-slate-500">Current plan</p>
                          <h2 className="text-xl font-bold text-slate-800">
                            {current ? current.planName : "No subscription"}
                          </h2>
                        </div>
                      </div>

                      {current && (
                        <span
                          className={`px-3 py-1 rounded-full text-xs font-semibold ${
                            getSubscriptionBadge(current.status).style
                          }`}
                        >
                          {getSubscriptionBadge(current.status).label}
                        </span>
                      )}
                    </div>

                    {current ? (
                      <>
                        <div className="grid grid-cols-2 gap-4 mt-5 text-sm">
                          <div>
                            <p className="text-slate-500">Billing cycle</p>
                            <p className="font-medium text-slate-800 capitalize">
                              {current.billing}
                            </p>
                          </div>
                          <div>
                            <p className="text-slate-500">Amount</p>
                            <p className="font-medium text-slate-800">
                              {money(current.amount)}
                              <span className="text-slate-400 text-xs">
                                {" "}
                                / {current.billing === "yearly" ? "year" : "month"}
                              </span>
                            </p>
                          </div>
                          <div>
                            <p className="text-slate-500">Start date</p>
                            <p className="font-medium text-slate-800">
                              {formatDate(current.startDate)}
                            </p>
                          </div>
                          <div>
                            <p className="text-slate-500">
                              {current.status === "cancelled"
                                ? "End date"
                                : "Next renewal date"}
                            </p>
                            <p className="font-medium text-slate-800">
                              {formatDate(current.endDate)}
                            </p>
                          </div>
                          <div>
                            <p className="text-slate-500">Payment status</p>
                            <p
                              className={`font-medium capitalize ${
                                current.paymentStatus === "paid"
                                  ? "text-green-600"
                                  : current.paymentStatus === "pending"
                                  ? "text-orange-600"
                                  : "text-red-600"
                              }`}
                            >
                              {current.paymentStatus}
                            </p>
                          </div>
                          <div>
                            <p className="text-slate-500">Storage limit</p>
                            <p className="font-medium text-slate-800">
                              {(current.plan?.storageLimit ?? current.storageLimit) || 0} GB
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-3 mt-6">
                          <button
                            type="button"
                            onClick={() => setTab("plans")}
                            className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2.5 rounded-lg text-sm font-medium"
                          >
                            {isLive ? "Change plan" : "Choose a plan"}
                            <ArrowRight size={16} />
                          </button>

                          {isAdmin && isLive && (
                            <button
                              type="button"
                              onClick={cancelSubscription}
                              disabled={cancelling}
                              className="flex items-center gap-2 border border-red-200 text-red-600 hover:bg-red-50 px-4 py-2.5 rounded-lg text-sm font-medium disabled:opacity-60"
                            >
                              <XCircle size={16} />
                              {cancelling ? "Cancelling..." : "Cancel subscription"}
                            </button>
                          )}
                        </div>
                      </>
                    ) : (
                      <div className="mt-5">
                        <p className="text-sm text-slate-500">
                          Your company has no subscription yet. Choose a plan to
                          start.
                        </p>
                        <button
                          type="button"
                          onClick={() => setTab("plans")}
                          className="mt-4 inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2.5 rounded-lg text-sm font-medium"
                        >
                          View plans
                          <ArrowRight size={16} />
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Usage */}
                  <div className="bg-white rounded-xl border border-slate-200 p-6">
                    <div className="flex items-center gap-3 mb-5">
                      <div className="p-3 bg-purple-100 text-purple-600 rounded-lg">
                        <HardDrive size={22} />
                      </div>
                      <div>
                        <p className="text-sm text-slate-500">Plan usage</p>
                        <h2 className="text-xl font-bold text-slate-800">
                          {effectivePlan
                            ? `${effectivePlan.name} limits`
                            : "No limits"}
                        </h2>
                      </div>
                    </div>

                    {[
                      {
                        key: "employees",
                        label: "Employees",
                        icon: Users,
                        data: usage.employees,
                      },
                      {
                        key: "projects",
                        label: "Projects",
                        icon: FolderKanban,
                        data: usage.projects,
                      },
                    ].map((item) => {
                      const Icon = item.icon;
                      const percent = usagePercent(item.data);
                      const full =
                        item.data.limit && item.data.used >= item.data.limit;

                      return (
                        <div key={item.key} className="mb-5 last:mb-0">
                          <div className="flex justify-between items-center text-sm mb-2">
                            <span className="flex items-center gap-2 text-slate-600">
                              <Icon size={16} className="text-slate-400" />
                              {item.label}
                            </span>
                            <span
                              className={`font-semibold tabular-nums ${
                                full ? "text-red-600" : "text-slate-800"
                              }`}
                            >
                              {item.data.used} / {item.data.limit ?? "—"}
                            </span>
                          </div>

                          <div className="bg-slate-100 h-2.5 rounded-full overflow-hidden">
                            <div
                              className={`h-2.5 rounded-full transition-all duration-500 ${
                                full
                                  ? "bg-red-500"
                                  : percent >= 80
                                  ? "bg-orange-500"
                                  : "bg-blue-600"
                              }`}
                              style={{ width: `${percent}%` }}
                            />
                          </div>

                          {full && (
                            <p className="text-xs text-red-600 mt-2">
                              Limit reached. Upgrade your plan to add more{" "}
                              {item.label.toLowerCase()}.
                            </p>
                          )}
                        </div>
                      );
                    })}

                    <div className="border-t border-slate-100 mt-5 pt-4 grid grid-cols-3 gap-3 text-center text-sm">
                      <div>
                        <p className="text-slate-500 text-xs">Employees</p>
                        <p className="font-bold text-slate-800">
                          {effectivePlan?.maxEmployees ?? "—"}
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-500 text-xs">Projects</p>
                        <p className="font-bold text-slate-800">
                          {effectivePlan?.maxProjects ?? "—"}
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-500 text-xs">Storage</p>
                        <p className="font-bold text-slate-800">
                          {effectivePlan?.storageLimit ?? "—"} GB
                        </p>
                      </div>
                    </div>

                    {!isLive && (
                      <p className="text-xs text-slate-500 mt-4">
                        Free plan limits apply until you start a paid plan.
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* ---------------- PLANS ---------------- */}
            {tab === "plans" && (
              <div className="space-y-5">
                <div className="flex flex-wrap justify-between items-center gap-3">
                  <div>
                    <h2 className="text-xl font-bold text-slate-800">
                      Available Plans
                    </h2>
                    <p className="text-sm text-slate-500 mt-1">
                      Choose the plan that fits your company. Upgrade or
                      downgrade at any time.
                    </p>
                  </div>

                  <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1">
                    {["monthly", "yearly"].map((item) => (
                      <button
                        key={item}
                        type="button"
                        onClick={() => setCycle(item)}
                        className={`px-4 py-2 rounded-md text-sm font-medium capitalize ${
                          cycle === item
                            ? "bg-blue-600 text-white"
                            : "text-slate-600 hover:bg-slate-50"
                        }`}
                      >
                        {item}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
                  {plans.map((plan) => {
                    const Icon = PLAN_ICONS[plan.name] || Zap;
                    const action = getPlanAction(plan);
                    const price =
                      cycle === "yearly" ? plan.yearlyPrice : plan.monthlyPrice;
                    const isCurrentPlan =
                      isLive &&
                      current &&
                      String(current.planId) === String(plan._id) &&
                      current.billing === cycle;

                    return (
                      <div
                        key={plan._id}
                        className={`bg-white rounded-xl p-6 flex flex-col border ${
                          isCurrentPlan
                            ? "border-blue-500 ring-2 ring-blue-100"
                            : "border-slate-200"
                        }`}
                      >
                        <div className="flex justify-between items-start">
                          <div className="p-3 bg-blue-100 text-blue-600 rounded-lg">
                            <Icon size={22} />
                          </div>

                          {isCurrentPlan && (
                            <span className="px-2.5 py-1 text-[11px] rounded-full bg-blue-100 text-blue-700 font-semibold">
                              Current
                            </span>
                          )}
                        </div>

                        <h3 className="text-lg font-bold mt-4 text-slate-800">
                          {plan.name}
                        </h3>
                        <p className="text-sm text-slate-500 mt-1 min-h-10">
                          {plan.description}
                        </p>

                        <div className="mt-4">
                          <span className="text-3xl font-bold text-slate-800">
                            ${price}
                          </span>
                          <span className="text-slate-500 text-sm">
                            /{cycle === "yearly" ? "year" : "month"}
                          </span>
                        </div>

                        <div className="border-t border-slate-100 my-4 pt-4 space-y-2.5 text-sm text-slate-600 flex-1">
                          <p className="flex items-center gap-2">
                            <Users size={16} className="text-blue-600 shrink-0" />
                            {plan.maxEmployees} employees
                          </p>
                          <p className="flex items-center gap-2">
                            <FolderKanban
                              size={16}
                              className="text-blue-600 shrink-0"
                            />
                            {plan.maxProjects} projects
                          </p>
                          <p className="flex items-center gap-2">
                            <HardDrive
                              size={16}
                              className="text-blue-600 shrink-0"
                            />
                            {plan.storageLimit} GB storage
                          </p>

                          {(plan.features || []).map((feature, index) => (
                            <p key={index} className="flex items-start gap-2">
                              <CheckCircle
                                size={16}
                                className="text-green-600 shrink-0 mt-0.5"
                              />
                              {feature}
                            </p>
                          ))}
                        </div>

                        <button
                          type="button"
                          disabled={action.type === "current" || !isAdmin}
                          onClick={() => openPlanModal(plan, action)}
                          className={`w-full mt-4 py-2.5 rounded-lg text-sm font-medium ${
                            action.type === "current" || !isAdmin
                              ? "bg-slate-100 text-slate-400 cursor-default"
                              : action.type === "downgrade"
                              ? "border border-slate-300 text-slate-700 hover:bg-slate-50"
                              : "bg-blue-600 hover:bg-blue-700 text-white"
                          }`}
                        >
                          {!isAdmin ? "View only" : action.label}
                        </button>
                      </div>
                    );
                  })}
                </div>

                {plans.length === 0 && (
                  <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-slate-500">
                    No plans found.
                  </div>
                )}
              </div>
            )}

            {/* ---------------- BILLING ---------------- */}
            {tab === "billing" && (
              <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                <div className="p-5 border-b border-slate-200 flex flex-wrap justify-between items-center gap-3">
                  <div>
                    <h2 className="text-lg font-bold text-slate-800">
                      Billing History
                    </h2>
                    <p className="text-sm text-slate-500 mt-1">
                      Invoices and payments for your company.
                    </p>
                  </div>

                  <span className="text-xs bg-slate-100 text-slate-600 px-3 py-1.5 rounded-full">
                    Payment provider: {provider}
                  </span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left">
                    <thead className="bg-slate-50 text-slate-500 text-sm">
                      <tr>
                        <th className="p-4">Invoice</th>
                        <th className="p-4">Description</th>
                        <th className="p-4">Billing</th>
                        <th className="p-4">Amount</th>
                        <th className="p-4">Issued</th>
                        <th className="p-4">Status</th>
                        <th className="p-4">Action</th>
                      </tr>
                    </thead>

                    <tbody>
                      {invoices.map((invoice) => {
                        const badge = getInvoiceBadge(invoice.status);

                        return (
                          <tr
                            key={invoice._id}
                            className="border-t border-slate-100 hover:bg-slate-50"
                          >
                            <td className="p-4">
                              <p className="font-semibold text-slate-800 text-sm">
                                {invoice.invoiceNumber}
                              </p>
                              <p className="text-xs text-slate-400">
                                {invoice.planName}
                              </p>
                            </td>

                            <td className="p-4 text-sm text-slate-600 max-w-60">
                              {invoice.description}
                            </td>

                            <td className="p-4 text-sm text-slate-600 capitalize">
                              {invoice.billing}
                            </td>

                            <td className="p-4 font-semibold text-slate-800">
                              {money(invoice.amount)}
                            </td>

                            <td className="p-4 text-sm text-slate-600">
                              {formatDate(invoice.issuedAt)}
                            </td>

                            <td className="p-4">
                              <span
                                className={`px-2.5 py-1 rounded-full text-xs font-semibold ${badge.style}`}
                              >
                                {badge.label}
                              </span>
                            </td>

                            <td className="p-4">
                              {invoice.status === "pending" ? (
                                isAdmin ? (
                                  <button
                                    type="button"
                                    onClick={() => startPayment(invoice)}
                                    disabled={busyId === invoice._id}
                                    className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-1.5 rounded-lg text-xs font-medium disabled:opacity-60"
                                  >
                                    {busyId === invoice._id
                                      ? "Starting..."
                                      : "Pay now"}
                                  </button>
                                ) : (
                                  <span className="text-xs text-slate-400">—</span>
                                )
                              ) : invoice.status === "paid" ? (
                                <span className="flex items-center gap-1 text-xs text-green-600">
                                  <CheckCircle size={14} />
                                  {formatDate(invoice.paidAt)}
                                </span>
                              ) : (
                                <span className="text-xs text-slate-400">—</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}

                      {invoices.length === 0 && (
                        <tr>
                          <td
                            colSpan="7"
                            className="text-center p-10 text-slate-500"
                          >
                            No invoices yet.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </>
        )}

        {/* Confirm Plan Modal */}
        {selected && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-xl w-full max-w-md max-h-[90vh] overflow-y-auto">
              <div className="flex justify-between items-center p-5 border-b">
                <h2 className="text-xl font-bold text-slate-800 capitalize">
                  {selected.action.type === "subscribe"
                    ? "Subscribe"
                    : selected.action.label}{" "}
                  — {selected.plan.name}
                </h2>
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="text-slate-500 hover:text-red-500"
                >
                  <X size={22} />
                </button>
              </div>

              <div className="p-5 space-y-4">
                {modalError && (
                  <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg p-3 text-sm">
                    {modalError}
                  </div>
                )}

                {selected.action.type === "downgrade" && (
                  <div className="bg-orange-50 border border-orange-200 text-orange-800 rounded-lg p-3 text-sm flex gap-2">
                    <AlertTriangle size={18} className="shrink-0 mt-0.5" />
                    Your limits go down with this plan. The change is blocked if
                    you use more than the new limits.
                  </div>
                )}

                <div className="bg-slate-50 rounded-lg p-4 text-sm space-y-2">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Plan</span>
                    <span className="font-semibold text-slate-800">
                      {selected.plan.name}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Billing</span>
                    <span className="font-semibold text-slate-800 capitalize">
                      {selected.plan.monthlyPrice === 0 &&
                      selected.plan.yearlyPrice === 0
                        ? "monthly"
                        : cycle}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Amount due now</span>
                    <span className="font-bold text-slate-800">
                      {money(
                        selected.plan.monthlyPrice === 0 &&
                          selected.plan.yearlyPrice === 0
                          ? 0
                          : cycle === "yearly"
                          ? selected.plan.yearlyPrice
                          : selected.plan.monthlyPrice
                      )}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Limits</span>
                    <span className="text-slate-700 text-right">
                      {selected.plan.maxEmployees} employees ·{" "}
                      {selected.plan.maxProjects} projects ·{" "}
                      {selected.plan.storageLimit} GB
                    </span>
                  </div>
                </div>

                {selected.action.type === "subscribe" &&
                  (selected.plan.monthlyPrice > 0 ||
                    selected.plan.yearlyPrice > 0) && (
                    <label className="flex items-start gap-2 text-sm text-slate-600">
                      <input
                        type="checkbox"
                        checked={useTrial}
                        onChange={(e) => setUseTrial(e.target.checked)}
                        className="mt-0.5"
                      />
                      <span>
                        Start with a 14-day free trial. Payment is due after the
                        trial ends.
                      </span>
                    </label>
                  )}

                <div className="flex justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setSelected(null)}
                    disabled={saving}
                    className="px-5 py-2.5 border rounded-lg text-slate-600 disabled:opacity-60"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={confirmPlan}
                    disabled={saving}
                    className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg disabled:opacity-60"
                  >
                    {saving ? "Working..." : "Confirm"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Payment Modal */}
        {paymentModal && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-xl w-full max-w-md max-h-[90vh] overflow-y-auto">
              <div className="flex justify-between items-center p-5 border-b">
                <h2 className="text-xl font-bold text-slate-800">Payment</h2>
                <button
                  type="button"
                  onClick={() => setPaymentModal(null)}
                  className="text-slate-500 hover:text-red-500"
                >
                  <X size={22} />
                </button>
              </div>

              <div className="p-5 space-y-4">
                {paymentError && (
                  <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg p-3 text-sm">
                    {paymentError}
                  </div>
                )}

                <div className="bg-slate-50 rounded-lg p-4 text-sm space-y-2">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Invoice</span>
                    <span className="font-semibold text-slate-800">
                      {paymentModal.invoice.invoiceNumber}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Amount</span>
                    <span className="font-bold text-slate-800">
                      {money(paymentModal.invoice.amount)}{" "}
                      {paymentModal.invoice.currency}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Provider</span>
                    <span className="font-semibold text-slate-800 capitalize">
                      {paymentModal.payment.provider}
                    </span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-slate-500">Reference</span>
                    <span className="font-mono text-xs text-slate-800 text-right break-all">
                      {paymentModal.payment.reference}
                    </span>
                  </div>
                </div>

                <p className="text-sm text-slate-600">
                  {paymentModal.payment.message ||
                    "Complete the payment with the provider, then confirm it here."}
                </p>

                <div className="bg-blue-50 border border-blue-100 text-blue-800 rounded-lg p-3 text-xs flex gap-2">
                  <Clock size={16} className="shrink-0 mt-0.5" />
                  The payment interface is ready for a real provider. In test
                  mode, Confirm Payment marks this invoice as paid.
                </div>

                <div className="flex justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setPaymentModal(null)}
                    disabled={confirming}
                    className="px-5 py-2.5 border rounded-lg text-slate-600 disabled:opacity-60"
                  >
                    Close
                  </button>
                  <button
                    type="button"
                    onClick={confirmPayment}
                    disabled={confirming}
                    className="px-5 py-2.5 bg-green-600 hover:bg-green-700 text-white rounded-lg disabled:opacity-60"
                  >
                    {confirming ? "Confirming..." : "Confirm Payment"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

      </div>
    </DashboardLayout>
  );
}
