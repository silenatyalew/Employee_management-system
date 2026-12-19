const mongoose = require("mongoose");

const Subscription = require("../models/Subscription");
const Invoice = require("../models/Invoice");
const Company = require("../models/Company");
const Plan = require("../models/Plan");
const { seedDefaultPlans } = require("../utils/defaultPlans");
const {
  LIVE_STATUSES,
  getLiveSubscription,
  getEffectivePlan,
  getUsage,
} = require("../utils/subscriptionLimits");
const paymentGateway = require("../services/paymentGateway");

// ---------- Small helpers ----------

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

const ALLOWED_COMPANY_PLANS = [
  "free",
  "basic",
  "professional",
  "enterprise",
];

function addPeriod(start, billing) {
  const end = new Date(start);

  if (billing === "yearly") {
    end.setFullYear(end.getFullYear() + 1);
  } else {
    end.setMonth(end.getMonth() + 1);
  }

  return end;
}

function addDays(start, days) {
  const end = new Date(start);
  end.setDate(end.getDate() + days);
  return end;
}

// Make the next invoice number for this company, for example INV-2026-0004.
async function nextInvoiceNumber(companyId) {
  const year = new Date().getFullYear();
  let sequence = (await Invoice.countDocuments({ companyId })) + 1;

  for (let i = 0; i < 100; i += 1) {
    const invoiceNumber = `INV-${year}-${String(sequence).padStart(4, "0")}`;
    const exists = await Invoice.exists({ companyId, invoiceNumber });

    if (!exists) return invoiceNumber;
    sequence += 1;
  }

  return `INV-${year}-${Date.now()}`;
}

// Save the plan name on the company record, when the name is supported.
async function syncCompanyPlanName(companyId, planName) {
  const key = String(planName || "").trim().toLowerCase();

  if (!ALLOWED_COMPANY_PLANS.includes(key)) return;

  await Company.updateOne({ _id: companyId }, { subscriptionPlan: key });
}

// Create one invoice record for a subscription.
async function createInvoice({
  companyId,
  subscription,
  description,
  amount,
  status,
  billing,
  planName,
  periodStart,
  periodEnd,
}) {
  const now = new Date();
  const dueDate = new Date(now);
  dueDate.setDate(dueDate.getDate() + 7);

  const invoice = await Invoice.create({
    companyId,
    subscriptionId: subscription._id,
    invoiceNumber: await nextInvoiceNumber(companyId),
    planName,
    billing,
    amount,
    currency: "USD",
    description,
    status,
    periodStart,
    periodEnd,
    issuedAt: now,
    dueDate: status === "pending" ? dueDate : now,
    paidAt: status === "paid" ? now : null,
  });

  return invoice;
}

// Close older unpaid invoices so the billing list stays clear.
async function cancelPendingInvoices(companyId, exceptId) {
  const filter = { companyId, status: "pending" };

  if (exceptId) filter._id = { $ne: exceptId };

  await Invoice.updateMany(filter, { status: "cancelled" });
}

// Start a payment for a pending invoice through the payment interface.
async function startPayment(companyId, invoice) {
  if (invoice.status !== "pending") return null;

  const company = await Company.findById(companyId).select("companyName");

  const payment = paymentGateway.createCheckout({
    invoice,
    company: company ? { name: company.companyName } : {},
  });

  invoice.paymentProvider = payment.provider;
  invoice.paymentReference = payment.reference;
  await invoice.save();

  return payment;
}

// Find or create the Free subscription for a company with no records at all.
async function ensureFirstSubscription(companyId, email) {
  const count = await Subscription.countDocuments({ companyId });

  if (count > 0) return;

  await seedDefaultPlans(companyId);

  const company = await Company.findById(companyId);

  if (!company) return;

  const freePlan = await Plan.findOne({ companyId, name: /^free$/i });

  if (!freePlan) return;

  const startDate = new Date();
  const endDate = addPeriod(startDate, "monthly");

  const subscription = await Subscription.create({
    companyId,
    planId: freePlan._id,
    companyName: company.companyName,
    email: email || "",
    planName: freePlan.name,
    billing: "monthly",
    amount: freePlan.monthlyPrice,
    maxEmployees: freePlan.maxEmployees,
    maxProjects: freePlan.maxProjects,
    storageLimit: freePlan.storageLimit,
    startDate,
    endDate,
    status: "active",
    paymentStatus: "paid",
  });

  await createInvoice({
    companyId,
    subscription,
    description: `${freePlan.name} plan — monthly`,
    amount: freePlan.monthlyPrice,
    status: "paid",
    billing: "monthly",
    planName: freePlan.name,
    periodStart: startDate,
    periodEnd: endDate,
  });

  await syncCompanyPlanName(companyId, freePlan.name);
}

// Attach the plan details to a subscription before sending it to the browser.
async function withPlan(companyId, subscription) {
  if (!subscription) return null;

  let plan = null;

  if (subscription.planId) {
    plan = await Plan.findOne({ _id: subscription.planId, companyId });
  }

  if (!plan) {
    plan = await Plan.findOne({
      companyId,
      name: new RegExp(`^${subscription.planName}$`, "i"),
    });
  }

  const object = subscription.toObject();
  delete object.companyId;

  return {
    ...object,
    plan: plan
      ? {
          _id: plan._id,
          name: plan.name,
          description: plan.description,
          monthlyPrice: plan.monthlyPrice,
          yearlyPrice: plan.yearlyPrice,
          maxEmployees: plan.maxEmployees,
          maxProjects: plan.maxProjects,
          storageLimit: plan.storageLimit,
          features: plan.features,
        }
      : null,
  };
}

// ---------- GET OVERVIEW (any logged-in role, company scoped) ----------
exports.getOverview = async (req, res) => {
  try {
    const companyId = req.user.companyId;
    const isAdmin = req.user.role === "company_admin";

    await seedDefaultPlans(companyId);

    // The admin always sees a subscription record. Other roles do not create one.
    if (isAdmin) {
      await ensureFirstSubscription(companyId, req.user.email);
    }

    const live = await getLiveSubscription(companyId);

    const latest = await Subscription.findOne({ companyId }).sort({
      createdAt: -1,
    });

    const currentDoc = live || latest;

    const [{ plan: effectivePlan }, usage] = await Promise.all([
      getEffectivePlan(companyId),
      getUsage(companyId),
    ]);

    const current = currentDoc
      ? await withPlan(companyId, currentDoc)
      : null;

    const overview = {
      current,
      isLive: Boolean(live),
      effectivePlan: effectivePlan
        ? {
            _id: effectivePlan._id,
            name: effectivePlan.name,
            maxEmployees: effectivePlan.maxEmployees,
            maxProjects: effectivePlan.maxProjects,
            storageLimit: effectivePlan.storageLimit,
          }
        : null,
      usage: {
        employees: {
          used: usage.employees,
          limit: effectivePlan ? effectivePlan.maxEmployees : null,
        },
        projects: {
          used: usage.projects,
          limit: effectivePlan ? effectivePlan.maxProjects : null,
        },
      },
      paymentProvider: paymentGateway.getProviderName(),
    };

    // Billing history is for the company admin only.
    if (isAdmin) {
      overview.invoices = await Invoice.find({ companyId })
        .sort({ issuedAt: -1 })
        .limit(5);
    }

    return res.status(200).json({ success: true, ...overview });
  } catch (error) {
    console.error("Get Subscription Overview Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to load the subscription overview.",
    });
  }
};

// ---------- SUBSCRIBE TO A PLAN (company admin) ----------
exports.subscribe = async (req, res) => {
  try {
    const companyId = req.user.companyId;
    const { planId, billing, trialDays } = req.body;

    if (!isValidId(planId)) {
      return res.status(400).json({
        success: false,
        message: "A valid plan is required.",
      });
    }

    const plan = await Plan.findOne({ _id: planId, companyId });

    if (!plan) {
      return res.status(404).json({
        success: false,
        message: "Plan not found.",
      });
    }

    if (plan.status !== "active") {
      return res.status(400).json({
        success: false,
        message: "This plan is not available.",
      });
    }

    if (billing !== undefined && !["monthly", "yearly"].includes(billing)) {
      return res.status(400).json({
        success: false,
        message: "Billing must be monthly or yearly.",
      });
    }

    const live = await getLiveSubscription(companyId);

    if (live) {
      return res.status(409).json({
        success: false,
        message:
          "Your company already has an active subscription. Use Change Plan to upgrade or downgrade.",
      });
    }

    const isFree = Number(plan.monthlyPrice) === 0 && Number(plan.yearlyPrice) === 0;
    const cleanBilling = isFree ? "monthly" : billing === "yearly" ? "yearly" : "monthly";

    let days = Number(trialDays || 0);

    if (!Number.isInteger(days) || days < 0 || days > 30) {
      return res.status(400).json({
        success: false,
        message: "Trial days must be a whole number from 0 to 30.",
      });
    }

    if (days > 0 && isFree) {
      return res.status(400).json({
        success: false,
        message: "The Free plan does not need a trial.",
      });
    }

    const startDate = new Date();
    const amount =
      cleanBilling === "yearly" ? plan.yearlyPrice : plan.monthlyPrice;
    const isTrial = days > 0;

    const endDate = isTrial
      ? addDays(startDate, days)
      : addPeriod(startDate, cleanBilling);

    const company = await Company.findById(companyId);

    const subscription = await Subscription.create({
      companyId,
      planId: plan._id,
      companyName: company ? company.companyName : "",
      email: req.user.email || "",
      planName: plan.name,
      billing: cleanBilling,
      amount,
      maxEmployees: plan.maxEmployees,
      maxProjects: plan.maxProjects,
      storageLimit: plan.storageLimit,
      startDate,
      endDate,
      status: isTrial ? "trial" : "active",
      paymentStatus: isTrial || amount === 0 ? "paid" : "pending",
    });

    // Old unpaid invoices from earlier subscriptions are closed.
    await cancelPendingInvoices(companyId);

    const invoice = await createInvoice({
      companyId,
      subscription,
      description: isTrial
        ? `${plan.name} plan — ${days}-day free trial`
        : `${plan.name} plan — ${cleanBilling}`,
      amount: isTrial ? 0 : amount,
      status: isTrial || amount === 0 ? "paid" : "pending",
      billing: cleanBilling,
      planName: plan.name,
      periodStart: startDate,
      periodEnd: endDate,
    });

    const payment = await startPayment(companyId, invoice);

    await syncCompanyPlanName(companyId, plan.name);

    return res.status(201).json({
      success: true,
      message: isTrial
        ? `Your ${plan.name} trial is active for ${days} days.`
        : `You are now on the ${plan.name} plan.`,
      subscription: await withPlan(companyId, subscription),
      invoice,
      payment,
    });
  } catch (error) {
    console.error("Subscribe Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to create the subscription.",
    });
  }
};

// ---------- UPGRADE OR DOWNGRADE (company admin) ----------
exports.changePlan = async (req, res) => {
  try {
    const companyId = req.user.companyId;
    const { planId, billing } = req.body;

    if (!isValidId(planId)) {
      return res.status(400).json({
        success: false,
        message: "A valid plan is required.",
      });
    }

    const live = await getLiveSubscription(companyId);

    if (!live) {
      return res.status(400).json({
        success: false,
        message: "There is no active subscription. Choose a plan to subscribe.",
      });
    }

    const plan = await Plan.findOne({ _id: planId, companyId });

    if (!plan) {
      return res.status(404).json({
        success: false,
        message: "Plan not found.",
      });
    }

    if (plan.status !== "active") {
      return res.status(400).json({
        success: false,
        message: "This plan is not available.",
      });
    }

    if (billing !== undefined && !["monthly", "yearly"].includes(billing)) {
      return res.status(400).json({
        success: false,
        message: "Billing must be monthly or yearly.",
      });
    }

    const isFree = Number(plan.monthlyPrice) === 0 && Number(plan.yearlyPrice) === 0;
    const cleanBilling = isFree ? "monthly" : billing === "yearly" ? "yearly" : "monthly";

    const samePlan = String(live.planId) === String(plan._id);

    if (samePlan && live.billing === cleanBilling) {
      return res.status(400).json({
        success: false,
        message: "This is already your current plan and billing cycle.",
      });
    }

    // The new plan must hold the people and projects the company has now.
    const usage = await getUsage(companyId);

    if (usage.employees > plan.maxEmployees) {
      return res.status(400).json({
        success: false,
        code: "LIMIT_REACHED",
        message: `Cannot change to ${plan.name}: it allows ${plan.maxEmployees} employees and your company has ${usage.employees}. Remove some employees or choose a larger plan.`,
      });
    }

    if (usage.projects > plan.maxProjects) {
      return res.status(400).json({
        success: false,
        code: "LIMIT_REACHED",
        message: `Cannot change to ${plan.name}: it allows ${plan.maxProjects} projects and your company has ${usage.projects}. Delete some projects or choose a larger plan.`,
      });
    }

    // Compare the monthly value to name the change correctly.
    const oldRate =
      live.billing === "yearly" ? live.amount / 12 : live.amount;
    const newRate =
      cleanBilling === "yearly" ? plan.yearlyPrice / 12 : plan.monthlyPrice;

    const direction =
      newRate > oldRate ? "upgrade" : newRate < oldRate ? "downgrade" : "change";

    const startDate = new Date();
    const endDate = addPeriod(startDate, cleanBilling);
    const amount =
      cleanBilling === "yearly" ? plan.yearlyPrice : plan.monthlyPrice;

    live.planId = plan._id;
    live.planName = plan.name;
    live.billing = cleanBilling;
    live.amount = amount;
    live.maxEmployees = plan.maxEmployees;
    live.maxProjects = plan.maxProjects;
    live.storageLimit = plan.storageLimit;
    live.startDate = startDate;
    live.endDate = endDate;
    live.status = "active";
    live.paymentStatus = amount === 0 ? "paid" : "pending";
    await live.save();

    await cancelPendingInvoices(companyId);

    const label =
      direction === "upgrade"
        ? "Upgrade"
        : direction === "downgrade"
        ? "Downgrade"
        : "Plan change";

    const invoice = await createInvoice({
      companyId,
      subscription: live,
      description: `${label} to ${plan.name} — ${cleanBilling}`,
      amount,
      status: amount === 0 ? "paid" : "pending",
      billing: cleanBilling,
      planName: plan.name,
      periodStart: startDate,
      periodEnd: endDate,
    });

    const payment = await startPayment(companyId, invoice);

    await syncCompanyPlanName(companyId, plan.name);

    return res.status(200).json({
      success: true,
      message: `${label} complete. You are now on the ${plan.name} plan.`,
      direction,
      subscription: await withPlan(companyId, live),
      invoice,
      payment,
    });
  } catch (error) {
    console.error("Change Plan Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to change the plan.",
    });
  }
};

// ---------- CANCEL SUBSCRIPTION (company admin) ----------
exports.cancelSubscription = async (req, res) => {
  try {
    const companyId = req.user.companyId;
    const live = await getLiveSubscription(companyId);

    if (!live) {
      return res.status(400).json({
        success: false,
        message: "There is no active subscription to cancel.",
      });
    }

    live.status = "cancelled";
    await live.save();

    await cancelPendingInvoices(companyId);

    // The company returns to the Free plan limits.
    await syncCompanyPlanName(companyId, "free");

    return res.status(200).json({
      success: true,
      message:
        "Subscription cancelled. Your company now uses the Free plan limits.",
      subscription: await withPlan(companyId, live),
    });
  } catch (error) {
    console.error("Cancel Subscription Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to cancel the subscription.",
    });
  }
};

// ---------- LIST BILLING HISTORY (company admin) ----------
exports.getInvoices = async (req, res) => {
  try {
    const invoices = await Invoice.find({ companyId: req.user.companyId }).sort({
      issuedAt: -1,
    });

    return res.status(200).json({
      success: true,
      count: invoices.length,
      invoices,
      paymentProvider: paymentGateway.getProviderName(),
    });
  } catch (error) {
    console.error("Get Invoices Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to load the billing history.",
    });
  }
};

// ---------- GET ONE INVOICE (company admin) ----------
exports.getInvoiceById = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid invoice ID.",
      });
    }

    const invoice = await Invoice.findOne({
      _id: req.params.id,
      companyId: req.user.companyId,
    });

    if (!invoice) {
      return res.status(404).json({
        success: false,
        message: "Invoice not found.",
      });
    }

    return res.status(200).json({ success: true, invoice });
  } catch (error) {
    console.error("Get Invoice Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to load the invoice.",
    });
  }
};

// ---------- START A PAYMENT FOR AN INVOICE (company admin) ----------
exports.payInvoice = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid invoice ID.",
      });
    }

    const invoice = await Invoice.findOne({
      _id: req.params.id,
      companyId: req.user.companyId,
    });

    if (!invoice) {
      return res.status(404).json({
        success: false,
        message: "Invoice not found.",
      });
    }

    if (invoice.status !== "pending") {
      return res.status(400).json({
        success: false,
        message: `This invoice is already ${invoice.status}.`,
      });
    }

    const payment = await startPayment(req.user.companyId, invoice);

    return res.status(200).json({
      success: true,
      message: "Payment started.",
      invoice,
      payment,
    });
  } catch (error) {
    console.error("Pay Invoice Error:", error);

    return res.status(500).json({
      success: false,
      message:
        error.message || "Failed to start the payment.",
    });
  }
};

// ---------- CONFIRM A PAYMENT (company admin) ----------
// Used by the manual provider. A real provider can call the same logic from
// a webhook handler.
exports.confirmPayment = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid invoice ID.",
      });
    }

    const invoice = await Invoice.findOne({
      _id: req.params.id,
      companyId: req.user.companyId,
    });

    if (!invoice) {
      return res.status(404).json({
        success: false,
        message: "Invoice not found.",
      });
    }

    if (invoice.status !== "pending") {
      return res.status(400).json({
        success: false,
        message: `This invoice is already ${invoice.status}.`,
      });
    }

    const reference = invoice.paymentReference || String(req.body.reference || "");

    if (!reference) {
      return res.status(400).json({
        success: false,
        message: "Start the payment before you confirm it.",
      });
    }

    const result = paymentGateway.verifyPayment(reference);

    if (!result.paid) {
      return res.status(402).json({
        success: false,
        message: "The payment is not complete yet.",
      });
    }

    const now = new Date();

    invoice.status = "paid";
    invoice.paidAt = now;
    invoice.paymentReference = reference;
    await invoice.save();

    let subscription = null;

    if (invoice.subscriptionId) {
      subscription = await Subscription.findOne({
        _id: invoice.subscriptionId,
        companyId: req.user.companyId,
      });

      if (subscription && subscription.paymentStatus !== "paid") {
        subscription.paymentStatus = "paid";
        await subscription.save();
      }
    }

    return res.status(200).json({
      success: true,
      message: "Payment confirmed. The invoice is paid.",
      invoice,
      subscription: subscription
        ? await withPlan(req.user.companyId, subscription)
        : null,
    });
  } catch (error) {
    console.error("Confirm Payment Error:", error);

    return res.status(500).json({
      success: false,
      message: error.message || "Failed to confirm the payment.",
    });
  }
};

// Keep the live statuses list used in other files.
exports.LIVE_STATUSES = LIVE_STATUSES;
