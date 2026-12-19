
const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authmiddleware");
const roleMiddleware = require("../middleware/roleMiddleware");

const {
  createProject,
  getProjects,
  getProjectById,
  updateProject,
  deleteProject,
  assignManager,
  addTeamMembers,
  removeTeamMember,
  changeStatus,
  recalculateProgress,
} = require("../controllers/projectController");

// All project routes require authentication.
router.use(authMiddleware);

// All roles can view projects.
// Controller must filter projects by role and company.
router.get("/", getProjects);
router.get("/:id", getProjectById);

// Only Admin can create projects.
router.post(
  "/",
  roleMiddleware("company_admin"),
  createProject
);

// Admin or assigned Manager can edit a project.
// Controller must verify project ownership.
router.put(
  "/:id",
  roleMiddleware("company_admin", "manager"),
  updateProject
);

// Only Admin can delete projects.
router.delete(
  "/:id",
  roleMiddleware("company_admin"),
  deleteProject
);

// Only Admin can assign a Manager.
router.patch(
  "/:id/manager",
  roleMiddleware("company_admin"),
  assignManager
);

// Admin or assigned Manager can manage team members.
router.post(
  "/:id/members",
  roleMiddleware("company_admin", "manager"),
  addTeamMembers
);

router.delete(
  "/:id/members/:userId",
  roleMiddleware("company_admin", "manager"),
  removeTeamMember
);

// Admin or assigned Manager can change project status.
router.patch(
  "/:id/status",
  roleMiddleware("company_admin", "manager"),
  changeStatus
);

// Admin or assigned Manager can recalculate progress.
router.patch(
  "/:id/progress",
  roleMiddleware("company_admin", "manager"),
  recalculateProgress
);

module.exports = router;
