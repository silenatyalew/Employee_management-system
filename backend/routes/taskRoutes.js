
const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authmiddleware");
const roleMiddleware = require("../middleware/roleMiddleware");

const {
  createTask,
  getTasks,
  getMyTasks,
  getProjectTasks,
  getTaskById,
  updateTask,
  changeTaskStatus,
  changeTaskPriority,
  assignTask,
  deleteTask,
} = require("../controllers/taskController");

// All task routes require authentication.
router.use(authMiddleware);

// Read tasks.
router.get("/", getTasks);
router.get("/my", getMyTasks);
router.get("/project/:projectId", getProjectTasks);
router.get("/:id", getTaskById);

// Company Admin and Managers create and manage tasks.
// The controller checks that a Manager owns the project.
router.post("/", roleMiddleware("company_admin", "manager"), createTask);
router.put("/:id", roleMiddleware("company_admin", "manager"), updateTask);
router.patch("/:id/priority", roleMiddleware("company_admin", "manager"), changeTaskPriority);
router.patch("/:id/assign", roleMiddleware("company_admin", "manager"), assignTask);
router.delete("/:id", roleMiddleware("company_admin", "manager"), deleteTask);

// Managers, Employees, and Interns can update task status.
// The controller must verify project ownership or task assignment.
router.patch("/:id/status", changeTaskStatus);

module.exports = router;
