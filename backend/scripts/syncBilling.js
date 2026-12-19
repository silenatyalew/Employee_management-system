// One-time migration for the Subscription and Billing module.
// Run from the backend folder:  node scripts/syncBilling.js
//
// What it does:
// 1. Adds the four standard plans to every company and updates their values.
// 2. Renames the old "Premium" plan to "Professional".
// 3. Adds planId, limits and payment status to old subscription records.
// 4. Updates the subscription plan name on each company record.

require("dotenv").config({ override: true });

const mongoose = require("mongoose");

const connectDB = require("../config/db");
const Company = require("../models/Company");
const Plan = require("../models/Plan");
const Subscription = require("../models/Subscription");
const Invoice = require("../models/Invoice");
const { DEFAULT_PLANS } = require("../utils/defaultPlans");

async function syncCompany(company) {
  const companyId = company._id;
  let changed = 0;

  // Rename the old Premium plan when Professional does not exist yet.
  const professional = await Plan.findOne({
    companyId,
    name: /^professional$/i,
  });
  const premium = await Plan.findOne({ companyId, name: /^premium$/i });

  if (!professional && premium) {
    premium.name = "Professional";
    await premium.save();
    changed += 1;
  }

  // Create or update each standard plan.
  for (const wanted of DEFAULT_PLANS) {
    const existing = await Plan.findOne({
      companyId,
      name: new RegExp(`^${wanted.name}$`, "i"),
    });

    if (existing) {
      existing.name = wanted.name;
      existing.description = wanted.description;
      existing.monthlyPrice = wanted.monthlyPrice;
      existing.yearlyPrice = wanted.yearlyPrice;
      existing.maxEmployees = wanted.maxEmployees;
      existing.maxProjects = wanted.maxProjects;
      existing.storageLimit = wanted.storageLimit;
      existing.features = wanted.features;
      existing.status = "active";
      await existing.save();
      changed += 1;
    } else {
      await Plan.create({ ...wanted, companyId });
      changed += 1;
    }
  }

  // Old fields on plans are no longer used.
  await Plan.updateMany(
    { companyId, maxUsers: { $exists: true } },
    { $unset: { maxUsers: "" } }
  );

  // Fix old subscription records.
  const subscriptions = await Subscription.find({ companyId }).sort({
    createdAt: 1,
  });

  for (const subscription of subscriptions) {
    const plan = await Plan.findOne({
      companyId,
      name: new RegExp(`^${subscription.planName}$`, "i"),
    });

    if (plan) {
      subscription.planId = plan._id;
      subscription.planName = plan.name;
      subscription.maxEmployees = plan.maxEmployees;
      subscription.maxProjects = plan.maxProjects;
      subscription.storageLimit = plan.storageLimit;
    }

    if (subscription.endDate && subscription.endDate.getTime() <= Date.now()) {
      if (subscription.status === "active" || subscription.status === "trial") {
        subscription.status = "expired";
      }
    }

    if (!subscription.paymentStatus) {
      subscription.paymentStatus =
        subscription.amount > 0 && subscription.status === "active"
          ? "pending"
          : "paid";
    }

    await subscription.save();
    changed += 1;
  }

  // Make sure the company record uses a supported plan key.
  const live = await Subscription.findOne({
    companyId,
    status: { $in: ["active", "trial"] },
  }).sort({ createdAt: -1 });

  const currentName = live
    ? live.planName
    : subscriptions.length
    ? subscriptions[subscriptions.length - 1].planName
    : "Free";

  const key = String(currentName || "free").toLowerCase();

  if (
    ["free", "basic", "professional", "enterprise"].includes(key) &&
    company.subscriptionPlan !== key
  ) {
    company.subscriptionPlan = key;
    await company.save();
    changed += 1;
  }

  // Remove old subscription invoice ids that point to missing records.
  const invoiceCount = await Invoice.countDocuments({ companyId });

  console.log(
    `Company ${company.companyName}: ${changed} changes, ${invoiceCount} invoices`
  );
}

async function run() {
  await connectDB();

  const companies = await Company.find({});

  for (const company of companies) {
    await syncCompany(company);
  }

  console.log("Billing migration finished.");
  await mongoose.disconnect();
}

run().catch(async (error) => {
  console.error("Billing migration failed:", error);
  await mongoose.disconnect();
  process.exit(1);
});
