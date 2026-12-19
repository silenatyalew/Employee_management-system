const mongoose = require("mongoose");

const Project = require("../models/Project");
const Task = require("../models/Task");
const User = require("../models/User");

// ---------- Small helpers ----------

const toObjectId = (id) => new mongoose.Types.ObjectId(String(id));

const percent = (part, total) => (total === 0 ? 0 : Math.round((part / total) * 100));

// Read the limit for the recent lists. It must stay small.
function getRecentLimit(query) {
  const value = Number(query.recent);
  if (!Number.isInteger(value) || value < 1) return 5;
  return Math.min(value, 20);
}

// Build the three filters for this user.
// The company filter is always present, so no query can leave the company.
async function buildDashboardFilter(user) {
  const companyId = toObjectId(user.companyId);
  const userId = toObjectId(user.userId);

  if (user.role === "company_admin") {
    const all = { companyId };
    return { projectFilter: all, taskFilter: { companyId } };
  }

  // Manager and staff see only the projects they belong to.
  const projectFilter = {
    companyId,
    $or: [{ manager: userId }, { teamMembers: userId }],
  };

  if (user.role === "manager") {
    const myProjects = await Project.find({
      companyId,
      manager: userId,
    }).select("_id");

    const projectIds = myProjects.map((project) => project._id);

    return {
      projectFilter,
      taskFilter: {
        companyId,
        $or: [{ projectId: { $in: projectIds } }, { assignedTo: userId }],
      },
    };
  }

  // Employee and intern see only their own tasks.
  return {
    projectFilter,
    taskFilter: { companyId, assignedTo: userId },
  };
}

// Count the users of this account in the correct scope.
// Admin: the whole company. Other roles: the people in their projects, plus themselves.
async function getUserStats(user, projectFilter) {
  const companyId = toObjectId(user.companyId);

  let userFilter;

  if (user.role === "company_admin") {
    userFilter = { companyId };
  } else {
    const projects = await Project.find(projectFilter).select(
      "manager teamMembers"
    );

    const ids = new Set([String(user.userId)]);

    projects.forEach((project) => {
      if (project.manager) ids.add(String(project.manager));
      project.teamMembers.forEach((member) => ids.add(String(member)));
    });

    userFilter = {
      companyId,
      _id: { $in: [...ids].map(toObjectId) },
    };
  }

  const groups = await User.aggregate([
    { $match: userFilter },
    {
      $group: {
        _id: { role: "$role", status: "$status" },
        count: { $sum: 1 },
      },
    },
  ]);

  const roleBreakdown = {
    company_admin: 0,
    manager: 0,
    employee: 0,
    intern: 0,
  };

  let activeUsers = 0;
  let inactiveUsers = 0;
  let totalUsers = 0;

  groups.forEach((group) => {
    const { role, status } = group._id;
    roleBreakdown[role] = (roleBreakdown[role] || 0) + group.count;
    totalUsers += group.count;

    if (status === "active") activeUsers += group.count;
    else inactiveUsers += group.count;
  });

  return { totalUsers, activeUsers, inactiveUsers, roleBreakdown };
}

// ---------- DASHBOARD SUMMARY ----------
exports.getDashboard = async (req, res) => {
  try {
    const recentLimit = getRecentLimit(req.query);

    const { projectFilter, taskFilter } = await buildDashboardFilter(req.user);

    const now = new Date();

    const overdueFilter = {
      ...taskFilter,
      status: { $ne: "done" },
      dueDate: { $lt: now },
    };

    const [
      userStats,
      totalProjects,
      activeProjects,
      completedProjects,
      onHoldProjects,
      taskGroups,
      overdueTasks,
      recentProjects,
      recentTasks,
    ] = await Promise.all([
      getUserStats(req.user, projectFilter),

      Project.countDocuments(projectFilter),
      Project.countDocuments({ ...projectFilter, status: "active" }),
      Project.countDocuments({ ...projectFilter, status: "completed" }),
      Project.countDocuments({ ...projectFilter, status: "on_hold" }),

      // One grouped query gives every task status count.
      Task.aggregate([
        { $match: taskFilter },
        { $group: { _id: "$status", count: { $sum: 1 } } },
      ]),

      Task.countDocuments(overdueFilter),

      Project.find(projectFilter)
        .sort({ createdAt: -1 })
        .limit(recentLimit)
        .populate("manager", "fullName email role")
        .populate("teamMembers", "fullName email role"),

      Task.find(taskFilter)
        .sort({ createdAt: -1 })
        .limit(recentLimit)
        .populate("assignedTo", "fullName email role")
        .populate("projectId", "title status"),
    ]);

    const taskStatus = { todo: 0, in_progress: 0, done: 0 };

    taskGroups.forEach((group) => {
      if (group._id in taskStatus) taskStatus[group._id] = group.count;
    });

    const totalTasks = taskStatus.todo + taskStatus.in_progress + taskStatus.done;

    // ---------- Month activity for the last 6 months ----------
    const monthStart = new Date(now.getFullYear(), now.getMonth() - 5, 1);

    const [createdGroups, completedGroups, projectProgress] = await Promise.all([
      Task.aggregate([
        { $match: { ...taskFilter, createdAt: { $gte: monthStart } } },
        {
          $group: {
            _id: { y: { $year: "$createdAt" }, m: { $month: "$createdAt" } },
            count: { $sum: 1 },
          },
        },
      ]),

      Task.aggregate([
        {
          $match: {
            ...taskFilter,
            status: "done",
            completedAt: { $gte: monthStart },
          },
        },
        {
          $group: {
            _id: {
              y: { $year: "$completedAt" },
              m: { $month: "$completedAt" },
            },
            count: { $sum: 1 },
          },
        },
      ]),

      Project.find(projectFilter)
        .sort({ updatedAt: -1 })
        .limit(6)
        .select("title progress status"),
    ]);

    const monthNames = [
      "Jan",
      "Feb",
      "Mar",
      "Apr",
      "May",
      "Jun",
      "Jul",
      "Aug",
      "Sep",
      "Oct",
      "Nov",
      "Dec",
    ];

    const monthlyActivity = [];

    for (let i = 0; i < 6; i += 1) {
      const date = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1);
      const key = `${date.getFullYear()}-${date.getMonth() + 1}`;

      const created = createdGroups.find(
        (group) => `${group._id.y}-${group._id.m}` === key
      );
      const completed = completedGroups.find(
        (group) => `${group._id.y}-${group._id.m}` === key
      );

      monthlyActivity.push({
        month: monthNames[date.getMonth()],
        created: created ? created.count : 0,
        completed: completed ? completed.count : 0,
      });
    }

    return res.status(200).json({
      success: true,
      role: req.user.role,
      generatedAt: now,

      stats: {
        totalUsers: userStats.totalUsers,
        activeUsers: userStats.activeUsers,
        inactiveUsers: userStats.inactiveUsers,

        managers: userStats.roleBreakdown.manager,
        employees: userStats.roleBreakdown.employee,
        interns: userStats.roleBreakdown.intern,

        totalProjects,
        activeProjects,
        completedProjects,
        onHoldProjects,

        totalTasks,
        todoTasks: taskStatus.todo,
        inProgressTasks: taskStatus.in_progress,
        doneTasks: taskStatus.done,
        overdueTasks,

        completionRate: percent(taskStatus.done, totalTasks),
        projectCompletionRate: percent(completedProjects, totalProjects),
      },

      roleBreakdown: userStats.roleBreakdown,
      taskStatusBreakdown: { ...taskStatus },

      monthlyActivity,
      projectProgress,

      recentProjects,
      recentTasks,
    });
  } catch (error) {
    console.error("Get Dashboard Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to load the dashboard.",
    });
  }
};
