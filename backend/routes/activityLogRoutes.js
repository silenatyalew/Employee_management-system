const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authmiddleware");
const roleMiddleware = require("../middleware/roleMiddleware");

const { getActivityLogs } = require("../controllers/activityLogController");

router.use(authMiddleware);
router.get("/", roleMiddleware("company_admin", "manager"), getActivityLogs);

module.exports = router;