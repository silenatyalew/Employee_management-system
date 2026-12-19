const Plan = require("../models/Plan");
const Subscription = require("../models/Subscription");
const User = require("../models/User");
const Project = require("../models/Project");
const { seedDefaultPlans } = require("./defaultPlans");

// Statuses that count as a live subscription.
const LIVE_STATUSES = ["active", "trial"];

// Find the live subscription of a company. If it ended, mark it expired.
async function getLiveSubscription(companyId) {
  const subscription = await Subscription.findOne({
    companyId,
    status: { $in: LIVE_STATUSES },
  }).sort({ endDate: -1, createdAt: -1 });

  if (!subscription) return null;

  if (subscription.endDate.getTime() <= Date.now()) {
    subscription.status = "expired";
    await subscription.save();
    return null;
  }

  return subscription;
}

// The plan that limits this company right now.
// With no live subscription, the Free plan limits apply.
async function getEffectivePlan(companyId) {
  await seedDefaultPlans(companyId);

  const subscription = await getLiveSubscription(companyId);

  if (subscription) {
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

    if (plan) return { plan, subscription };

    // The plan was deleted, so use the copied limits on the record.
    return {
      plan: {
        _id: null,
        name: subscription.planName,
        monthlyPrice: 0,
        yearlyPrice: 0,
        maxEmployees: subscription.maxEmployees,
        maxProjects: subscription.maxProjects,
        storageLimit: subscription.storageLimit,
        features: [],
      },
      subscription,
    };
  }

  const freePlan = await Plan.findOne({
    companyId,
    name: /^free$/i,
  });

  return { plan: freePlan, subscription: null };
}

// Count what the company uses now.
async function getUsage(companyId) {
  const [employees, projects] = await Promise.all([
    User.countDocuments({ companyId }),
    Project.countDocuments({ companyId }),
  ]);

  return { employees, projects };
}

// Build the usage numbers and limits for the API.
async function getOverviewData(companyId) {
  const [{ plan, subscription }, usage] = await Promise.all([
    getEffectivePlan(companyId),
    getUsage(companyId),
  ]);

  const limits = {
    maxEmployees: plan ? plan.maxEmployees : null,
    maxProjects: plan ? plan.maxProjects : null,
    storageLimit: plan ? plan.storageLimit : null,
  };

  return {
    subscription,
    plan,
    usage: {
      employees: { used: usage.employees, limit: limits.maxEmployees },
      projects: { used: usage.projects, limit: limits.maxProjects },
    },
    limits,
  };
}

// Check one limit before a create action.
// Returns null when the action is allowed, or an error object when it is blocked.
async function checkLimit(companyId, kind) {
  const { plan } = await getEffectivePlan(companyId);

  if (!plan) return null;

  const usage = await getUsage(companyId);

  const isEmployee = kind === "employees";
  const used = isEmployee ? usage.employees : usage.projects;
  const limit = isEmployee ? plan.maxEmployees : plan.maxProjects;
  const label = isEmployee ? "employees" : "projects";
  const verb = isEmployee ? "add more employees" : "add more projects";

  if (used < limit) return null;

  return {
    status: 403,
    code: "LIMIT_REACHED",
    limit,
    used,
    planName: plan.name,
    message: `Your ${plan.name} plan allows up to ${limit} ${label}. You have ${used}. Upgrade your plan in Subscriptions to ${verb}.`,
  };
}

module.exports = {
  LIVE_STATUSES,
  getLiveSubscription,
  getEffectivePlan,
  getUsage,
  getOverviewData,
  checkLimit,
};
