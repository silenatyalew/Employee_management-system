const mongoose = require("mongoose");

const planSchema = new mongoose.Schema(
  {
    // Every plan belongs to one company. The API always reads this from the token.
    companyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Company",
      required: true,
      index: true,
    },

    name: {
      type: String,
      required: true,
      trim: true,
    },

    description: {
      type: String,
      default: "",
      trim: true,
    },

    monthlyPrice: {
      type: Number,
      default: 0,
      min: 0,
    },

    yearlyPrice: {
      type: Number,
      default: 0,
      min: 0,
    },

    // Maximum number of user accounts in the company (admin included).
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

    // Storage limit in gigabytes. Shown on the plan and billing pages.
    storageLimit: {
      type: Number,
      default: 1,
      min: 0,
    },

    features: {
      type: [String],
      default: [],
    },

    status: {
      type: String,
      enum: ["active", "inactive"],
      default: "active",
    },
  },
  { timestamps: true }
);

// One company cannot have two plans with the same name.
planSchema.index({ companyId: 1, name: 1 }, { unique: true });

module.exports = mongoose.model("Plan", planSchema);
