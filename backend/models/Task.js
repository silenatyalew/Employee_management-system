const mongoose = require("mongoose");

const taskSchema = new mongoose.Schema(
  {
    companyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Company",
      required: true,
      index: true,
    },

    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Project",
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

    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    assignedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    priority: {
      type: String,
      enum: ["low", "medium", "high"],
      default: "medium",
    },

    status: {
      type: String,
      enum: ["todo", "in_progress", "done"],
      default: "todo",
    },

    dueDate: {
      type: Date,
      required: true,
    },

    // The time the task changed to "done". It is empty for other statuses.
    completedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

// Fast company-scoped queries for lists and filters.
taskSchema.index({ companyId: 1, projectId: 1 });
taskSchema.index({ companyId: 1, assignedTo: 1 });
taskSchema.index({ companyId: 1, status: 1 });
taskSchema.index({ companyId: 1, priority: 1 });

// Keep completedAt correct when a task is saved.
taskSchema.pre("save", function () {
  if (this.isModified("status")) {
    this.completedAt = this.status === "done" ? new Date() : null;
  }
});

// A task is late when it is not done and the due date has passed.
taskSchema.virtual("isOverdue").get(function () {
  return this.status !== "done" && this.dueDate < new Date();
});

taskSchema.set("toJSON", { virtuals: true });
taskSchema.set("toObject", { virtuals: true });

module.exports = mongoose.model("Task", taskSchema);
