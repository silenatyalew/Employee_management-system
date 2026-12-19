const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authmiddleware");
const roleMiddleware = require("../middleware/roleMiddleware");

const {
  createStaff,
  getStaff,
  getStaffById,
  updateStaff,
  changeStaffStatus,
  deleteStaff,
} = require("../controllers/employeeController");

// Every employee route needs a login.
router.use(authMiddleware);

// Every logged-in staff role may read the team list of the company.
router.get(
  "/",
  roleMiddleware("company_admin", "manager", "employee", "intern"),
  getStaff
);

// All other employee routes are company admin only.
router.use(roleMiddleware("company_admin"));

// Read one user of this company.
router.get("/:id", getStaffById);

// Create a manager, employee, or intern.
router.post("/", createStaff);

// Update details. The role "company_admin" is blocked in the controller.
router.put("/:id", updateStaff);

// Activate or deactivate an account.
router.patch("/:id/status", changeStaffStatus);

// Delete an account. Company admin only (enforced above).
router.delete("/:id", deleteStaff);

module.exports = router;
