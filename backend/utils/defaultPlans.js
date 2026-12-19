const Plan = require("../models/Plan");

// The four standard plans. They are created for a company only when it has no plans yet.
const DEFAULT_PLANS = [
  {
    name: "Free",
    description: "For small teams that want to try the basics.",
    monthlyPrice: 0,
    yearlyPrice: 0,
    maxEmployees: 5,
    maxProjects: 3,
    storageLimit: 1,
    features: [
      "Basic dashboard",
      "Employee management",
      "Basic task management",
      "Email support",
    ],
    status: "active",
  },
  {
    name: "Basic",
    description: "For small teams and growing businesses.",
    monthlyPrice: 19,
    yearlyPrice: 190,
    maxEmployees: 25,
    maxProjects: 15,
    storageLimit: 10,
    features: [
      "Everything in Free",
      "Project management",
      "Team roles and permissions",
      "Reports",
      "Email support",
    ],
    status: "active",
  },
  {
    name: "Professional",
    description: "For growing organizations that need more power.",
    monthlyPrice: 49,
    yearlyPrice: 490,
    maxEmployees: 100,
    maxProjects: 100,
    storageLimit: 50,
    features: [
      "Everything in Basic",
      "Advanced reports",
      "Priority support",
      "More storage",
      "Subscription and billing tools",
    ],
    status: "active",
  },
  {
    name: "Enterprise",
    description: "For large organizations with high volume needs.",
    monthlyPrice: 149,
    yearlyPrice: 1490,
    maxEmployees: 1000,
    maxProjects: 1000,
    storageLimit: 500,
    features: [
      "Everything in Professional",
      "Highest limits",
      "Dedicated support",
      "Maximum storage",
      "Custom onboarding",
    ],
    status: "active",
  },
];

// Create the default plans for this company, but only once.
async function seedDefaultPlans(companyId) {
  const count = await Plan.countDocuments({ companyId });

  if (count > 0) return;

  try {
    await Plan.insertMany(
      DEFAULT_PLANS.map((plan) => ({ ...plan, companyId }))
    );
  } catch (error) {
    // Two requests can arrive together. The first one makes the plans,
    // so a duplicate key error is safe to ignore.
    if (error.code !== 11000) {
      throw error;
    }
  }
}

module.exports = { DEFAULT_PLANS, seedDefaultPlans };
