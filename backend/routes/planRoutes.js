const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authmiddleware");
const roleMiddleware = require("../middleware/roleMiddleware");

const {
  getPlans,
  createPlan,
  updatePlan,
  deletePlan,
} = require("../controllers/planController");

// Every plan route needs a login.
router.use(authMiddleware);

// Every logged-in staff role may view the plans.
router.get(
  "/",
  roleMiddleware("company_admin", "manager", "employee", "intern"),
  getPlans
);

// Only the company admin may change the plans.
router.use(roleMiddleware("company_admin"));

router.post("/", createPlan);
router.put("/:id", updatePlan);
router.delete("/:id", deletePlan);

module.exports = router;
