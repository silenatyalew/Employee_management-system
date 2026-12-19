const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authmiddleware");
const roleMiddleware = require("../middleware/roleMiddleware");

const {
  getDepartments,
  createDepartment,
  updateDepartment,
  deleteDepartment,
} = require("../controllers/departmentController");

router.use(authMiddleware);

router.get("/", getDepartments);

router.post("/", roleMiddleware("company_admin"), createDepartment);
router.put("/:id", roleMiddleware("company_admin"), updateDepartment);
router.delete("/:id", roleMiddleware("company_admin"), deleteDepartment);

module.exports = router;