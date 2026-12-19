const mongoose = require("mongoose");

const subscriptionSchema = new mongoose.Schema(
  {
    // The company that owns this subscription record.
    companyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Company",
      required: true,
      index: true,
    },

    // The plan chosen for this subscription.
    planId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Plan",
      default: null,
    },

    // Copies of the plan values at the time of subscribing.
    // Old invoices and records stay correct if the plan changes later.
    companyName: {
      type: String,
      default: "",
      trim: true,
    },

    email: {
      type: String,
      default: "",
      trim: true,
    },

    planName: {
      type: String,
      required: true,
      trim: true,
    },

    billing: {
      type: String,
      enum: ["monthly", "yearly"],
      default: "monthly",
    },

    amount: {
      type: Number,
      default: 0,
      min: 0,
    },

    // Limits copied from the plan so the company can be checked quickly.
    maxEmployees: {
      type: Number,
      default: 5,
      min: 1,
    },

    maxProjects: {
      type: Number,
      default: 5,
      min: 1,
    },

    storageLimit: {
      type: Number,
      default: 1,
      min: 0,
    },

    startDate: {
      type: Date,
      required: true,
    },

    endDate: {
      type: Date,
      required: true,
    },

    status: {
      type: String,
      enum: ["active", "trial", "expired", "cancelled"],
      default: "active",
    },

    paymentStatus: {
      type: String,
      enum: ["paid", "pending", "failed"],
      default: "paid",
    },
  },
  { timestamps: true }
);

// Fast lookup of the current subscription of one company.
subscriptionSchema.index({ companyId: 1, status: 1, endDate: -1 });

module.exports = mongoose.model("Subscription", subscriptionSchema);
