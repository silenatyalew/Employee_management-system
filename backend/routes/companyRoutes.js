const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authmiddleware");
const roleMiddleware = require("../middleware/roleMiddleware");

const { getCompany, updateCompany } = require("../controllers/companyController");

// Company settings belong to the company admin only.
router.use(authMiddleware);
router.use(roleMiddleware("company_admin"));

// Read the current settings.
router.get("/", getCompany);

// Update profile, notification or preference fields. Every field is optional.
router.patch("/", updateCompany);

module.exports = router;
