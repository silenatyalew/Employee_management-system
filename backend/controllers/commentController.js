const mongoose = require("mongoose");

const Comment = require("../models/Comment");
const Task = require("../models/Task");
const Project = require("../models/Project");

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

// Check that the target exists and the user may see it.
async function canAccessTarget(user, targetType, targetId) {
  if (targetType === "task") {
    const task = await Task.findOne({ _id: targetId, companyId: user.companyId });
    if (!task) return false;
    // Staff may only comment on their own tasks.
    if (["employee", "intern"].includes(user.role)) {
      return String(task.assignedTo) === String(user.userId);
    }
    return true;
  }
  if (targetType === "project") {
    const project = await Project.findOne({ _id: targetId, companyId: user.companyId });
    if (!project) return false;
    if (user.role === "company_admin") return true;
    return String(project.manager) === String(user.userId) ||
      (project.teamMembers || []).some((m) => String(m) === String(user.userId));
  }
  return false;
}

exports.getComments = async (req, res) => {
  try {
    const { targetType, targetId } = req.params;

    if (!["task", "project"].includes(targetType) || !isValidId(targetId)) {
      return res.status(400).json({ success: false, message: "Invalid target." });
    }

    const allowed = await canAccessTarget(req.user, targetType, targetId);
    if (!allowed) {
      return res.status(404).json({ success: false, message: "Target not found." });
    }

    const comments = await Comment.find({
      companyId: req.user.companyId,
      targetType,
      targetId,
    })
      .populate("author", "fullName email role avatar")
      .sort({ createdAt: 1 });

    return res.status(200).json({ success: true, count: comments.length, comments });
  } catch (error) {
    console.error("Get Comments Error:", error);
    return res.status(500).json({ success: false, message: "Failed to load comments." });
  }
};

exports.addComment = async (req, res) => {
  try {
    const { targetType, targetId } = req.params;
    const { text } = req.body;

    if (!["task", "project"].includes(targetType) || !isValidId(targetId)) {
      return res.status(400).json({ success: false, message: "Invalid target." });
    }

    if (!text || !String(text).trim()) {
      return res.status(400).json({ success: false, message: "Comment text is required." });
    }

    const allowed = await canAccessTarget(req.user, targetType, targetId);
    if (!allowed) {
      return res.status(404).json({ success: false, message: "Target not found." });
    }

    const comment = await Comment.create({
      companyId: req.user.companyId,
      targetType,
      targetId,
      author: req.user.userId,
      text: String(text).trim(),
    });

    const populated = await Comment.findById(comment._id).populate(
      "author",
      "fullName email role avatar"
    );

    return res.status(201).json({ success: true, message: "Comment added.", comment: populated });
  } catch (error) {
    console.error("Add Comment Error:", error);
    return res.status(500).json({ success: false, message: "Failed to add comment." });
  }
};

exports.deleteComment = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid comment ID." });
    }

    const comment = await Comment.findOne({
      _id: req.params.id,
      companyId: req.user.companyId,
    });

    if (!comment) {
      return res.status(404).json({ success: false, message: "Comment not found." });
    }

    // Only the author or a company admin may delete.
    if (
      String(comment.author) !== String(req.user.userId) &&
      req.user.role !== "company_admin" &&
      req.user.role !== "super_admin"
    ) {
      return res.status(403).json({ success: false, message: "You cannot delete this comment." });
    }

    await Comment.deleteOne({ _id: comment._id, companyId: req.user.companyId });

    return res.status(200).json({ success: true, message: "Comment deleted." });
  } catch (error) {
    console.error("Delete Comment Error:", error);
    return res.status(500).json({ success: false, message: "Failed to delete comment." });
  }
};