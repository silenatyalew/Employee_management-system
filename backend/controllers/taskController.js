const mongoose = require("mongoose");

const Task = require("../models/Task");
const Project = require("../models/Project");
const User = require("../models/User");
const { notify } = require("../utils/notify");

// ---------- Small helpers ----------

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

const escapeRegex = (text) =>
  String(text).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const TASK_STATUSES = ["todo", "in_progress", "done"];
const TASK_PRIORITIES = ["low", "medium", "high"];

// Load one project of the same company. Returns null when it is not found.
async function loadProject(projectId, companyId) {
  if (!isValidId(projectId)) {
    return null;
  }

  return Project.findOne({ _id: projectId, companyId });
}

// Check if this user may see the tasks of this project.
function canAccessProject(user, project) {
  if (!project) {
    return false;
  }

  if (user.role === "company_admin") {
    return true;
  }

  if (String(project.manager) === String(user.userId)) {
    return true;
  }

  return project.teamMembers.some(
    (member) => String(member) === String(user.userId)
  );
}

// Check if this user may create, edit or delete tasks of this project.
function canManageProjectTasks(user, project) {
  if (!project) {
    return false;
  }

  if (user.role === "company_admin") {
    return true;
  }

  return (
    user.role === "manager" &&
    String(project.manager) === String(user.userId)
  );
}

// Check that the assigned user is an active employee or intern of this company.
async function findAssignee(companyId, userId) {
  if (!isValidId(userId)) {
    return null;
  }

  return User.findOne({
    _id: userId,
    companyId,
    role: { $in: ["employee", "intern"] },
    status: "active",
  }).select("fullName email role");
}

const populateTask = (query) =>
  query
    .populate("assignedTo", "fullName email role")
    .populate("assignedBy", "fullName email role")
    .populate("projectId", "title status manager teamMembers");

// Build the query filter for the task list of one user.
async function buildAccessFilter(user) {
  const filter = { companyId: user.companyId };

  if (user.role === "company_admin") {
    return filter;
  }

  if (user.role === "manager") {
    const myProjects = await Project.find({
      companyId: user.companyId,
      manager: user.userId,
    }).select("_id");

    filter.$or = [
      { projectId: { $in: myProjects.map((project) => project._id) } },
      { assignedTo: user.userId },
    ];

    return filter;
  }

  // Employee and intern see only their own tasks.
  filter.assignedTo = user.userId;

  return filter;
}

// Recalculate the project progress after a task change.
// It never throws. A progress error must not fail the task request.
async function refreshProjectProgress(projectId, companyId) {
  try {
    await Project.recalculateProgress(projectId, companyId);
  } catch (error) {
    console.error("Progress update failed:", error.message);
  }
}

// ---------- CREATE TASK (company admin, or the project manager) ----------
exports.createTask = async (req, res) => {
  try {
    const {
      projectId,
      title,
      description,
      assignedTo,
      priority,
      status,
      dueDate,
    } = req.body;

    if (!projectId || !title || !String(title).trim() || !assignedTo || !dueDate) {
      return res.status(400).json({
        success: false,
        message: "projectId, title, assignedTo, and dueDate are required.",
      });
    }

    const project = await loadProject(projectId, req.user.companyId);

    if (!project) {
      return res.status(404).json({
        success: false,
        message: "Project not found in your company.",
      });
    }

    if (!canManageProjectTasks(req.user, project)) {
      return res.status(403).json({
        success: false,
        message: "Only the company admin or the project manager can create tasks.",
      });
    }

    const due = new Date(dueDate);

    if (Number.isNaN(due.getTime())) {
      return res.status(400).json({
        success: false,
        message: "dueDate is not a valid date.",
      });
    }

    if (priority !== undefined && !TASK_PRIORITIES.includes(priority)) {
      return res.status(400).json({
        success: false,
        message: "Priority must be low, medium, or high.",
      });
    }

    if (status !== undefined && !TASK_STATUSES.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Status must be todo, in_progress, or done.",
      });
    }

    const assignee = await findAssignee(req.user.companyId, assignedTo);

    if (!assignee) {
      return res.status(400).json({
        success: false,
        message: "Active employee or intern not found in your company.",
      });
    }

    const task = await Task.create({
      companyId: req.user.companyId,
      projectId: project._id,
      title: String(title).trim(),
      description: description || "",
      assignedTo: assignee._id,
      assignedBy: req.user.userId,
      priority: priority || "medium",
      status: status || "todo",
      dueDate: due,
    });

    await refreshProjectProgress(project._id, req.user.companyId);

    // Tell the assignee about the new task.
    await notify({
      companyId: req.user.companyId,
      userId: assignee._id,
      title: "New task assigned",
      message: `You were assigned "${task.title}" in project "${project.title}". Due ${due.toDateString()}.`,
      type: "task",
    });

    const populated = await populateTask(Task.findById(task._id));

    return res.status(201).json({
      success: true,
      message: "Task created successfully.",
      task: populated,
    });
  } catch (error) {
    console.error("Create Task Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to create task.",
    });
  }
};

// ---------- GET COMPANY TASKS (all roles, scoped) ----------
exports.getTasks = async (req, res) => {
  try {
    const { search, status, priority, projectId, assignedTo, sort } = req.query;

    const filter = await buildAccessFilter(req.user);

    // Add filters with $and so the role scope stays correct.
    const extra = {};

    if (search && String(search).trim() !== "") {
      const pattern = new RegExp(escapeRegex(String(search).trim()), "i");
      extra.$or = [{ title: pattern }, { description: pattern }];
    }

    if (status) {
      if (!TASK_STATUSES.includes(status)) {
        return res.status(400).json({
          success: false,
          message: "Status must be todo, in_progress, or done.",
        });
      }

      extra.status = status;
    }

    if (priority) {
      if (!TASK_PRIORITIES.includes(priority)) {
        return res.status(400).json({
          success: false,
          message: "Priority must be low, medium, or high.",
        });
      }

      extra.priority = priority;
    }

    if (projectId) {
      if (!isValidId(projectId)) {
        return res.status(400).json({
          success: false,
          message: "Invalid project ID.",
        });
      }

      // A manager may only filter inside their own projects.
      if (req.user.role === "manager") {
        const project = await loadProject(projectId, req.user.companyId);

        if (!project || !canAccessProject(req.user, project)) {
          return res.status(403).json({
            success: false,
            message: "You cannot view tasks of this project.",
          });
        }
      }

      extra.projectId = projectId;
    }

    if (assignedTo) {
      if (!isValidId(assignedTo)) {
        return res.status(400).json({
          success: false,
          message: "Invalid user ID.",
        });
      }

      // Employees and interns can only look at themselves.
      if (
        ["employee", "intern"].includes(req.user.role) &&
        String(assignedTo) !== String(req.user.userId)
      ) {
        return res.status(403).json({
          success: false,
          message: "You can only view your own tasks.",
        });
      }

      extra.assignedTo = assignedTo;
    }

    // $and keeps the role scope and the filters apart, so nothing cancels out.
    const query =
      Object.keys(extra).length > 0 ? { $and: [filter, extra] } : filter;

    const sortOption =
      sort === "dueDate"
        ? { dueDate: 1 }
        : sort === "priority"
        ? { priority: 1 }
        : { createdAt: -1 };

    const tasks = await populateTask(Task.find(query).sort(sortOption));

    return res.status(200).json({
      success: true,
      count: tasks.length,
      tasks,
    });
  } catch (error) {
    console.error("Get Tasks Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve tasks.",
    });
  }
};

// ---------- GET MY TASKS ----------
exports.getMyTasks = async (req, res) => {
  try {
    const tasks = await populateTask(
      Task.find({
        companyId: req.user.companyId,
        assignedTo: req.user.userId,
      }).sort({ dueDate: 1 })
    );

    return res.status(200).json({
      success: true,
      count: tasks.length,
      tasks,
    });
  } catch (error) {
    console.error("Get My Tasks Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve your tasks.",
    });
  }
};

// ---------- GET TASKS OF ONE PROJECT ----------
exports.getProjectTasks = async (req, res) => {
  try {
    const project = await loadProject(req.params.projectId, req.user.companyId);

    if (!project) {
      return res.status(404).json({
        success: false,
        message: "Project not found.",
      });
    }

    if (!canAccessProject(req.user, project)) {
      return res.status(403).json({
        success: false,
        message: "You cannot view tasks of this project.",
      });
    }

    const filter = {
      companyId: req.user.companyId,
      projectId: project._id,
    };

    // Staff see only their own tasks inside the project.
    if (["employee", "intern"].includes(req.user.role)) {
      filter.assignedTo = req.user.userId;
    }

    if (req.query.status) {
      if (!TASK_STATUSES.includes(req.query.status)) {
        return res.status(400).json({
          success: false,
          message: "Status must be todo, in_progress, or done.",
        });
      }

      filter.status = req.query.status;
    }

    const tasks = await populateTask(Task.find(filter).sort({ createdAt: -1 }));

    return res.status(200).json({
      success: true,
      count: tasks.length,
      tasks,
    });
  } catch (error) {
    console.error("Get Project Tasks Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve project tasks.",
    });
  }
};

// ---------- GET ONE TASK ----------
exports.getTaskById = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid task ID.",
      });
    }

    const task = await populateTask(
      Task.findOne({ _id: req.params.id, companyId: req.user.companyId })
    );

    if (!task) {
      return res.status(404).json({
        success: false,
        message: "Task not found.",
      });
    }

    const project = await loadProject(task.projectId._id, req.user.companyId);

    if (!canAccessProject(req.user, project)) {
      return res.status(404).json({
        success: false,
        message: "Task not found.",
      });
    }

    // Staff can read only their own task.
    if (
      ["employee", "intern"].includes(req.user.role) &&
      String(task.assignedTo._id) !== String(req.user.userId)
    ) {
      return res.status(404).json({
        success: false,
        message: "Task not found.",
      });
    }

    return res.status(200).json({ success: true, task });
  } catch (error) {
    console.error("Get Task Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve task.",
    });
  }
};

// ---------- UPDATE TASK (admin, or the project manager) ----------
exports.updateTask = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid task ID.",
      });
    }

    const task = await Task.findOne({
      _id: req.params.id,
      companyId: req.user.companyId,
    });

    if (!task) {
      return res.status(404).json({
        success: false,
        message: "Task not found.",
      });
    }

    const project = await loadProject(task.projectId, req.user.companyId);

    if (!canManageProjectTasks(req.user, project)) {
      return res.status(403).json({
        success: false,
        message: "Only the company admin or the project manager can edit this task.",
      });
    }

    const updates = {};
    const oldProjectId = task.projectId;

    if (req.body.title !== undefined) {
      if (!String(req.body.title).trim()) {
        return res.status(400).json({
          success: false,
          message: "Title cannot be empty.",
        });
      }

      updates.title = String(req.body.title).trim();
    }

    if (req.body.description !== undefined) {
      updates.description = req.body.description;
    }

    if (req.body.priority !== undefined) {
      if (!TASK_PRIORITIES.includes(req.body.priority)) {
        return res.status(400).json({
          success: false,
          message: "Priority must be low, medium, or high.",
        });
      }

      updates.priority = req.body.priority;
    }

    if (req.body.dueDate !== undefined) {
      const due = new Date(req.body.dueDate);

      if (Number.isNaN(due.getTime())) {
        return res.status(400).json({
          success: false,
          message: "dueDate is not a valid date.",
        });
      }

      updates.dueDate = due;
    }

    if (req.body.status !== undefined) {
      if (!TASK_STATUSES.includes(req.body.status)) {
        return res.status(400).json({
          success: false,
          message: "Status must be todo, in_progress, or done.",
        });
      }

      updates.status = req.body.status;
    }

    if (req.body.assignedTo !== undefined) {
      const assignee = await findAssignee(
        req.user.companyId,
        req.body.assignedTo
      );

      if (!assignee) {
        return res.status(400).json({
          success: false,
          message: "Active employee or intern not found in your company.",
        });
      }

      updates.assignedTo = assignee._id;
    }

    if (req.body.projectId !== undefined) {
      if (String(req.body.projectId) !== String(task.projectId)) {
        const newProject = await loadProject(
          req.body.projectId,
          req.user.companyId
        );

        if (!newProject) {
          return res.status(404).json({
            success: false,
            message: "New project not found in your company.",
          });
        }

        if (!canManageProjectTasks(req.user, newProject)) {
          return res.status(403).json({
            success: false,
            message: "You cannot move a task into that project.",
          });
        }

        updates.projectId = newProject._id;
      }
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        success: false,
        message: "No valid fields provided for update.",
      });
    }

    // Remember the old values so we can tell the assignee what changed.
    const previousAssignee = task.assignedTo;
    const previousDueDate = task.dueDate ? new Date(task.dueDate).getTime() : null;
    const previousStatus = task.status;
    const previousPriority = task.priority;

    // Use save() so the completedAt hook runs.
    Object.assign(task, updates);
    await task.save();

    // Progress can change in two projects when the task moves.
    await refreshProjectProgress(task.projectId, req.user.companyId);

    if (String(oldProjectId) !== String(task.projectId)) {
      await refreshProjectProgress(oldProjectId, req.user.companyId);
    }

    // Tell the assignee when the task changes in a way that matters to them.
    const assigneeId = task.assignedTo;

    if (String(assigneeId) !== String(req.user.userId)) {
      if (String(previousAssignee) !== String(assigneeId)) {
        await notify({
          companyId: req.user.companyId,
          userId: assigneeId,
          title: "Task assigned to you",
          message: `You were assigned "${task.title}".`,
          type: "task",
        });
      } else {
        const changes = [];

        if (previousDueDate !== new Date(task.dueDate).getTime()) {
          changes.push("deadline");
        }
        if (previousPriority !== task.priority) {
          changes.push("priority");
        }
        if (previousStatus !== task.status) {
          changes.push("status");
        }

        if (changes.length > 0) {
          await notify({
            companyId: req.user.companyId,
            userId: assigneeId,
            title: "Task updated",
            message: `"${task.title}" changed: ${changes.join(", ")}.`,
            type: "task",
          });
        }
      }
    }

    const populated = await populateTask(Task.findById(task._id));

    return res.status(200).json({
      success: true,
      message: "Task updated successfully.",
      task: populated,
    });
  } catch (error) {
    console.error("Update Task Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update task.",
    });
  }
};

// ---------- CHANGE TASK STATUS (manager, or the assigned user) ----------
exports.changeTaskStatus = async (req, res) => {
  try {
    const { status } = req.body;

    if (!TASK_STATUSES.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Status must be todo, in_progress, or done.",
      });
    }

    if (!isValidId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid task ID.",
      });
    }

    const task = await populateTask(
      Task.findOne({ _id: req.params.id, companyId: req.user.companyId })
    );

    if (!task) {
      return res.status(404).json({
        success: false,
        message: "Task not found.",
      });
    }

    const projectId = task.projectId._id;
    const isAssignee = String(task.assignedTo._id) === String(req.user.userId);
    const project = await loadProject(projectId, req.user.companyId);
    const isProjectManager = canManageProjectTasks(req.user, project);

    if (!isAssignee && !isProjectManager) {
      return res.status(403).json({
        success: false,
        message: "You can only change the status of your own tasks.",
      });
    }

    // Staff may start or finish a task. Only admin and manager can send it back to To Do.
    if (!isProjectManager && status === "todo") {
      return res.status(403).json({
        success: false,
        message:
          "You can set in_progress or done. Only the admin or project manager can set To Do.",
      });
    }

    task.status = status;
    await task.save();

    await refreshProjectProgress(projectId, req.user.companyId);

    // Tell the other side about the status change.
    const statusLabel = status.replace("_", " ");

    if (!isAssignee) {
      await notify({
        companyId: req.user.companyId,
        userId: task.assignedTo._id,
        title: "Task status updated",
        message: `"${task.title}" is now ${statusLabel}.`,
        type: "task",
      });
    } else if (project && project.manager) {
      await notify({
        companyId: req.user.companyId,
        userId: project.manager,
        title: "Task status updated",
        message: `${req.user.fullName} set "${task.title}" to ${statusLabel}.`,
        type: "task",
      });
    }

    const updated = await populateTask(Task.findById(task._id));

    return res.status(200).json({
      success: true,
      message: "Task status updated successfully.",
      task: updated,
    });
  } catch (error) {
    console.error("Change Task Status Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to change task status.",
    });
  }
};

// ---------- CHANGE TASK PRIORITY (admin, or the project manager) ----------
exports.changeTaskPriority = async (req, res) => {
  try {
    const { priority } = req.body;

    if (!TASK_PRIORITIES.includes(priority)) {
      return res.status(400).json({
        success: false,
        message: "Priority must be low, medium, or high.",
      });
    }

    if (!isValidId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid task ID.",
      });
    }

    const task = await Task.findOne({
      _id: req.params.id,
      companyId: req.user.companyId,
    });

    if (!task) {
      return res.status(404).json({
        success: false,
        message: "Task not found.",
      });
    }

    const project = await loadProject(task.projectId, req.user.companyId);

    if (!canManageProjectTasks(req.user, project)) {
      return res.status(403).json({
        success: false,
        message: "Only the company admin or the project manager can change the priority.",
      });
    }

    task.priority = priority;
    await task.save();

    if (String(task.assignedTo) !== String(req.user.userId)) {
      await notify({
        companyId: req.user.companyId,
        userId: task.assignedTo,
        title: "Task priority changed",
        message: `"${task.title}" priority is now ${priority}.`,
        type: "task",
      });
    }

    const updated = await populateTask(Task.findById(task._id));

    return res.status(200).json({
      success: true,
      message: "Task priority updated successfully.",
      task: updated,
    });
  } catch (error) {
    console.error("Change Task Priority Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to change task priority.",
    });
  }
};

// ---------- ASSIGN TASK (admin, or the project manager) ----------
exports.assignTask = async (req, res) => {
  try {
    const { assignedTo } = req.body;

    if (!assignedTo) {
      return res.status(400).json({
        success: false,
        message: "assignedTo is required.",
      });
    }

    if (!isValidId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid task ID.",
      });
    }

    const task = await Task.findOne({
      _id: req.params.id,
      companyId: req.user.companyId,
    });

    if (!task) {
      return res.status(404).json({
        success: false,
        message: "Task not found.",
      });
    }

    const project = await loadProject(task.projectId, req.user.companyId);

    if (!canManageProjectTasks(req.user, project)) {
      return res.status(403).json({
        success: false,
        message: "Only the company admin or the project manager can assign this task.",
      });
    }

    const assignee = await findAssignee(req.user.companyId, assignedTo);

    if (!assignee) {
      return res.status(400).json({
        success: false,
        message: "Active employee or intern not found in your company.",
      });
    }

    task.assignedTo = assignee._id;
    task.assignedBy = req.user.userId;
    await task.save();

    if (String(assignee._id) !== String(req.user.userId)) {
      await notify({
        companyId: req.user.companyId,
        userId: assignee._id,
        title: "Task assigned to you",
        message: `You were assigned "${task.title}".`,
        type: "task",
      });
    }

    const updated = await populateTask(Task.findById(task._id));

    return res.status(200).json({
      success: true,
      message: `Task assigned to ${assignee.fullName}.`,
      task: updated,
    });
  } catch (error) {
    console.error("Assign Task Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to assign task.",
    });
  }
};

// ---------- DELETE TASK (admin, or the project manager) ----------
exports.deleteTask = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid task ID.",
      });
    }

    const task = await Task.findOne({
      _id: req.params.id,
      companyId: req.user.companyId,
    });

    if (!task) {
      return res.status(404).json({
        success: false,
        message: "Task not found.",
      });
    }

    const project = await loadProject(task.projectId, req.user.companyId);

    if (!canManageProjectTasks(req.user, project)) {
      return res.status(403).json({
        success: false,
        message: "Only the company admin or the project manager can delete this task.",
      });
    }

    const projectId = task.projectId;

    await Task.deleteOne({ _id: task._id, companyId: req.user.companyId });

    await refreshProjectProgress(projectId, req.user.companyId);

    return res.status(200).json({
      success: true,
      message: "Task deleted successfully.",
    });
  } catch (error) {
    console.error("Delete Task Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to delete task.",
    });
  }
};
