const mongoose = require("mongoose");

const projectSchema = new mongoose.Schema(
  {
    companyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Company",
      required: true,
      index: true,
    },

    title: {
      type: String,
      required: true,
      trim: true,
    },

    description: {
      type: String,
      trim: true,
      default: "",
    },

    // The manager can be empty for a short time. The admin assigns one later.
    manager: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    teamMembers: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],

    deadline: {
      type: Date,
      required: true,
    },

    status: {
      type: String,
      enum: ["active", "completed", "on_hold"],
      default: "active",
    },

    // This value is calculated from the tasks. Do not trust values from the browser.
    progress: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },

    // The user who created the project.
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  { timestamps: true }
);

// Fast company-scoped queries.
projectSchema.index({ companyId: 1, status: 1 });
projectSchema.index({ companyId: 1, manager: 1 });
projectSchema.index({ companyId: 1, teamMembers: 1 });

/**
 * Recalculate the progress of one project from its tasks.
 * Returns the new progress number (0 to 100).
 */
projectSchema.statics.recalculateProgress = async function (projectId, companyId) {
  const Task = mongoose.model("Task");

  const filter = { projectId };

  // Add the company filter only when a companyId is given.
  // This keeps every query inside one company.
  if (companyId) {
    filter.companyId = companyId;
  }

  const total = await Task.countDocuments(filter);
  const done = await Task.countDocuments({ ...filter, status: "done" });

  const progress = total === 0 ? 0 : Math.round((done / total) * 100);

  await this.updateOne(
    { _id: projectId, ...(companyId ? { companyId } : {}) },
    { $set: { progress } }
  );

  return progress;
};

module.exports = mongoose.model("Project", projectSchema);
