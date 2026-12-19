const mongoose = require("mongoose");

const Project = require("../models/Project");
const User = require("../models/User");
const Task = require("../models/Task");
const { checkLimit } = require("../utils/subscriptionLimits");
const { notify } = require("../utils/notify");

// ---------- Small helpers ----------

// Check that a value looks like a MongoDB ObjectId.
const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

// Make user text safe for a regular expression search.
const escapeRegex = (text) =>
  String(text).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Roles that can be added to a project team.
const TEAM_ROLES = ["employee", "intern"];

// Build the query filter for one user's list of projects.
// The company filter is always added. The role filter keeps users inside their own work.
function buildAccessFilter(user) {
  const filter = { companyId: user.companyId };

  if (user.role === "company_admin") {
    return filter;
  }

  filter.$or = [{ manager: user.userId }, { teamMembers: user.userId }];

  return filter;
}

// Check if this user can change the project.
function canManageProject(user, project) {
  if (user.role === "company_admin") {
    return true;
  }

  if (user.role === "manager" && project.manager) {
    return String(project.manager._id || project.manager) === String(user.userId);
  }

  return false;
}

// Load the active users of this company and check each ID.
// Returns { users } on success or { error } on failure.
async function loadTeamMembers(companyId, ids) {
  if (!Array.isArray(ids)) {
    return { error: "Team members must be an array of user IDs." };
  }

  if (!ids.every((id) => isValidId(id))) {
    return { error: "One or more team member IDs are invalid." };
  }

  // Remove duplicate IDs.
  const uniqueIds = [...new Set(ids.map(String))];

  const users = await User.find({
    _id: { $in: uniqueIds },
    companyId,
    role: { $in: TEAM_ROLES },
    status: "active",
  }).select("fullName email role");

  if (users.length !== uniqueIds.length) {
    return {
      error:
        "One or more team members are invalid, inactive, or not an employee or intern of your company.",
    };
  }

  return { users, uniqueIds };
}

// Find an active manager of this company.
async function findCompanyManager(companyId, managerId) {
  if (!isValidId(managerId)) {
    return null;
  }

  return User.findOne({
    _id: managerId,
    companyId,
    role: "manager",
    status: "active",
  });
}

// Load one project that this user is allowed to see.
async function findAccessibleProject(req) {
  const project = await Project.findOne({
    _id: req.params.id,
    ...buildAccessFilter(req.user),
  })
    .populate("manager", "fullName email role")
    .populate("teamMembers", "fullName email role");

  return project;
}

// Add the manager and team member details to a project document.
const populateProject = (query) =>
  query
    .populate("manager", "fullName email role")
    .populate("teamMembers", "fullName email role");

// ---------- CREATE PROJECT (company admin) ----------
exports.createProject = async (req, res) => {
  try {
    const { title, description, manager, teamMembers, deadline, status } =
      req.body;

    if (!title || !String(title).trim() || !deadline) {
      return res.status(400).json({
        success: false,
        message: "Title and deadline are required.",
      });
    }

    const deadlineDate = new Date(deadline);

    if (Number.isNaN(deadlineDate.getTime())) {
      return res.status(400).json({
        success: false,
        message: "Deadline is not a valid date.",
      });
    }

    if (status && !["active", "completed", "on_hold"].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Status must be active, completed, or on_hold.",
      });
    }

    // Stop the company when it reached the project limit of its plan.
    const limit = await checkLimit(req.user.companyId, "projects");

    if (limit) {
      return res.status(limit.status).json({
        success: false,
        code: limit.code,
        message: limit.message,
        limit: limit.limit,
        used: limit.used,
        planName: limit.planName,
      });
    }

    // A manager always owns the projects they create.
    // An admin may choose an active manager of this company.
    let managerId = null;

    if (req.user.role === "manager") {
      managerId = req.user.userId;
    } else if (manager) {
      const managerUser = await findCompanyManager(req.user.companyId, manager);

      if (!managerUser) {
        return res.status(400).json({
          success: false,
          message: "Active manager not found in your company.",
        });
      }

      managerId = managerUser._id;
    }

    // Team members are optional.
    let memberIds = [];

    if (teamMembers !== undefined) {
      const result = await loadTeamMembers(req.user.companyId, teamMembers);

      if (result.error) {
        return res.status(400).json({ success: false, message: result.error });
      }

      memberIds = result.uniqueIds;
    }

    const project = await Project.create({
      companyId: req.user.companyId,
      title: String(title).trim(),
      description: description || "",
      manager: managerId,
      teamMembers: memberIds,
      deadline: deadlineDate,
      status: status || "active",
      progress: 0,
      createdBy: req.user.userId,
    });

    // Tell the manager and the team members about the new project.
    if (managerId) {
      await notify({
        companyId: req.user.companyId,
        userId: managerId,
        title: "New project assigned",
        message: `You are now the manager of "${project.title}".`,
        type: "project",
      });
    }

    for (const memberId of memberIds) {
      await notify({
        companyId: req.user.companyId,
        userId: memberId,
        title: "Added to a project",
        message: `You were added to the project "${project.title}".`,
        type: "project",
      });
    }

    const populated = await populateProject(Project.findById(project._id));

    return res.status(201).json({
      success: true,
      message: "Project created successfully.",
      project: populated,
    });
  } catch (error) {
    console.error("Create Project Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to create project.",
    });
  }
};

// ---------- GET PROJECTS (all roles, scoped) ----------
exports.getProjects = async (req, res) => {
  try {
    const { search, status, manager, sort } = req.query;

    const filter = buildAccessFilter(req.user);

    if (search && String(search).trim() !== "") {
      const pattern = new RegExp(escapeRegex(String(search).trim()), "i");

      // Only admin and manager may search by manager name.
      const searchParts = [{ title: pattern }, { description: pattern }];

      if (req.user.role !== "company_admin") {
        // Keep the role scope together with the search.
        filter.$and = [{ $or: filter.$or }, { $or: searchParts }];
        delete filter.$or;
      } else {
        filter.$or = searchParts;
      }
    }

    if (status) {
      if (!["active", "completed", "on_hold"].includes(status)) {
        return res.status(400).json({
          success: false,
          message: "Status must be active, completed, or on_hold.",
        });
      }

      filter.status = status;
    }

    if (manager) {
      if (!isValidId(manager)) {
        return res.status(400).json({
          success: false,
          message: "Invalid manager ID.",
        });
      }

      filter.manager = manager;
    }

    const sortOption =
      sort === "deadline" ? { deadline: 1 } : { createdAt: -1 };

    const projects = await populateProject(
      Project.find(filter).sort(sortOption)
    );

    return res.status(200).json({
      success: true,
      count: projects.length,
      projects,
    });
  } catch (error) {
    console.error("Get Projects Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve projects.",
    });
  }
};

// ---------- GET ONE PROJECT (all roles, scoped) ----------
exports.getProjectById = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid project ID.",
      });
    }

    const project = await findAccessibleProject(req);

    if (!project) {
      return res.status(404).json({
        success: false,
        message: "Project not found.",
      });
    }

    return res.status(200).json({ success: true, project });
  } catch (error) {
    console.error("Get Project Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve project.",
    });
  }
};

// ---------- UPDATE PROJECT (admin, or the project manager) ----------
exports.updateProject = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid project ID.",
      });
    }

    const project = await findAccessibleProject(req);

    if (!project) {
      return res.status(404).json({
        success: false,
        message: "Project not found.",
      });
    }

    if (!canManageProject(req.user, project)) {
      return res.status(403).json({
        success: false,
        message: "Only the company admin or the project manager can edit this project.",
      });
    }

    const oldDeadline = project.deadline
      ? new Date(project.deadline).getTime()
      : null;

    const updates = {};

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

    if (req.body.deadline !== undefined) {
      const deadlineDate = new Date(req.body.deadline);

      if (Number.isNaN(deadlineDate.getTime())) {
        return res.status(400).json({
          success: false,
          message: "Deadline is not a valid date.",
        });
      }

      updates.deadline = deadlineDate;
    }

    if (req.body.status !== undefined) {
      if (!["active", "completed", "on_hold"].includes(req.body.status)) {
        return res.status(400).json({
          success: false,
          message: "Status must be active, completed, or on_hold.",
        });
      }

      updates.status = req.body.status;
    }

    // manager, teamMembers and progress have their own endpoints.
    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        success: false,
        message:
          "No valid fields provided. Use the manager, members, status, or progress endpoint.",
      });
    }

    const updated = await populateProject(
      Project.findOneAndUpdate(
        { _id: project._id, companyId: req.user.companyId },
        updates,
        { new: true, runValidators: true }
      )
    );

    // Tell the manager when the deadline changes.
    if (
      updates.deadline &&
      project.manager &&
      String(project.manager._id) !== String(req.user.userId) &&
      oldDeadline !== new Date(updates.deadline).getTime()
    ) {
      await notify({
        companyId: req.user.companyId,
        userId: project.manager._id,
        title: "Project deadline changed",
        message: `The deadline of "${project.title}" changed to ${new Date(
          updates.deadline
        ).toDateString()}.`,
        type: "project",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Project updated successfully.",
      project: updated,
    });
  } catch (error) {
    console.error("Update Project Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update project.",
    });
  }
};

// ---------- DELETE PROJECT (company admin) ----------
exports.deleteProject = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid project ID.",
      });
    }

    const project = await Project.findOneAndDelete({
      _id: req.params.id,
      companyId: req.user.companyId,
    });

    if (!project) {
      return res.status(404).json({
        success: false,
        message: "Project not found.",
      });
    }

    // Remove the tasks of this project too, so no orphans are left behind.
    const taskResult = await Task.deleteMany({
      companyId: req.user.companyId,
      projectId: project._id,
    });

    return res.status(200).json({
      success: true,
      message: "Project deleted successfully.",
      deletedTasks: taskResult.deletedCount,
    });
  } catch (error) {
    console.error("Delete Project Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to delete project.",
    });
  }
};

// ---------- ASSIGN MANAGER (company admin) ----------
exports.assignManager = async (req, res) => {
  try {
    const { managerId } = req.body;

    if (!managerId) {
      return res.status(400).json({
        success: false,
        message: "managerId is required.",
      });
    }

    const managerUser = await findCompanyManager(
      req.user.companyId,
      managerId
    );

    if (!managerUser) {
      return res.status(400).json({
        success: false,
        message: "Active manager not found in your company.",
      });
    }

    const project = await populateProject(
      Project.findOneAndUpdate(
        { _id: req.params.id, companyId: req.user.companyId },
        { manager: managerUser._id },
        { new: true }
      )
    );

    if (!project) {
      return res.status(404).json({
        success: false,
        message: "Project not found.",
      });
    }

    await notify({
      companyId: req.user.companyId,
      userId: managerUser._id,
      title: "Project assigned",
      message: `You are now the manager of "${project.title}".`,
      type: "project",
    });

    return res.status(200).json({
      success: true,
      message: `${managerUser.fullName} is now the project manager.`,
      project,
    });
  } catch (error) {
    console.error("Assign Manager Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to assign manager.",
    });
  }
};

// ---------- ADD TEAM MEMBERS (admin, or the project manager) ----------
exports.addTeamMembers = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid project ID.",
      });
    }

    const project = await findAccessibleProject(req);

    if (!project) {
      return res.status(404).json({
        success: false,
        message: "Project not found.",
      });
    }

    if (!canManageProject(req.user, project)) {
      return res.status(403).json({
        success: false,
        message: "Only the company admin or the project manager can change the team.",
      });
    }

    const result = await loadTeamMembers(
      req.user.companyId,
      req.body.userIds
    );

    if (result.error) {
      return res.status(400).json({ success: false, message: result.error });
    }

    // Add only the IDs that are not in the team yet.
    const existing = project.teamMembers.map((member) => String(member._id));
    const newIds = result.uniqueIds.filter((id) => !existing.includes(id));

    if (newIds.length === 0) {
      return res.status(400).json({
        success: false,
        message: "These users are already team members.",
      });
    }

    project.teamMembers.push(...newIds);
    await project.save();

    // Tell each new member that they joined the project.
    for (const user of result.users) {
      if (newIds.includes(String(user._id))) {
        await notify({
          companyId: req.user.companyId,
          userId: user._id,
          title: "Added to a project",
          message: `You were added to the project "${project.title}".`,
          type: "project",
        });
      }
    }

    const updated = await populateProject(Project.findById(project._id));

    return res.status(200).json({
      success: true,
      message: "Team members added successfully.",
      added: newIds.length,
      project: updated,
    });
  } catch (error) {
    console.error("Add Team Members Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to add team members.",
    });
  }
};

// ---------- REMOVE TEAM MEMBER (admin, or the project manager) ----------
exports.removeTeamMember = async (req, res) => {
  try {
    const { userId } = req.params;

    if (!isValidId(req.params.id) || !isValidId(userId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid project or user ID.",
      });
    }

    const project = await findAccessibleProject(req);

    if (!project) {
      return res.status(404).json({
        success: false,
        message: "Project not found.",
      });
    }

    if (!canManageProject(req.user, project)) {
      return res.status(403).json({
        success: false,
        message: "Only the company admin or the project manager can change the team.",
      });
    }

    const isMember = project.teamMembers.some(
      (member) => String(member._id) === String(userId)
    );

    if (!isMember) {
      return res.status(404).json({
        success: false,
        message: "This user is not a team member.",
      });
    }

    project.teamMembers = project.teamMembers.filter(
      (member) => String(member._id) !== String(userId)
    );

    await project.save();

    const updated = await populateProject(Project.findById(project._id));

    return res.status(200).json({
      success: true,
      message: "Team member removed successfully.",
      project: updated,
    });
  } catch (error) {
    console.error("Remove Team Member Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to remove team member.",
    });
  }
};

// ---------- CHANGE PROJECT STATUS (admin, or the project manager) ----------
exports.changeStatus = async (req, res) => {
  try {
    const { status } = req.body;

    if (!["active", "completed", "on_hold"].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Status must be active, completed, or on_hold.",
      });
    }

    const project = await findAccessibleProject(req);

    if (!project) {
      return res.status(404).json({
        success: false,
        message: "Project not found.",
      });
    }

    if (!canManageProject(req.user, project)) {
      return res.status(403).json({
        success: false,
        message: "Only the company admin or the project manager can change the status.",
      });
    }

    project.status = status;
    await project.save();

    if (
      project.manager &&
      String(project.manager._id) !== String(req.user.userId)
    ) {
      await notify({
        companyId: req.user.companyId,
        userId: project.manager._id,
        title: "Project status changed",
        message: `"${project.title}" is now ${status.replace("_", " ")}.`,
        type: "project",
      });
    }

    const updated = await populateProject(Project.findById(project._id));

    return res.status(200).json({
      success: true,
      message: "Project status updated successfully.",
      project: updated,
    });
  } catch (error) {
    console.error("Change Project Status Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to change project status.",
    });
  }
};

// ---------- RECALCULATE PROGRESS (admin, or the project manager) ----------
exports.recalculateProgress = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid project ID.",
      });
    }

    const project = await findAccessibleProject(req);

    if (!project) {
      return res.status(404).json({
        success: false,
        message: "Project not found.",
      });
    }

    if (!canManageProject(req.user, project)) {
      return res.status(403).json({
        success: false,
        message: "Only the company admin or the project manager can update the progress.",
      });
    }

    // Count this project's tasks and save the real percentage.
    await Project.recalculateProgress(project._id, req.user.companyId);

    const updated = await populateProject(Project.findById(project._id));

    const totalTasks = await Task.countDocuments({
      companyId: req.user.companyId,
      projectId: project._id,
    });

    const doneTasks = await Task.countDocuments({
      companyId: req.user.companyId,
      projectId: project._id,
      status: "done",
    });

    return res.status(200).json({
      success: true,
      message: "Project progress recalculated.",
      totalTasks,
      doneTasks,
      project: updated,
    });
  } catch (error) {
    console.error("Recalculate Progress Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to recalculate progress.",
    });
  }
};
