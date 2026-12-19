const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authmiddleware");

const { getDashboard } = require("../controllers/dashboardController");

// The dashboard needs a login. The controller limits the data by role and company.
router.get("/", authMiddleware, getDashboard);

module.exports = router;
