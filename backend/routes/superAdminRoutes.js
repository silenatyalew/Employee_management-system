const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authmiddleware");
const roleMiddleware = require("../middleware/roleMiddleware");

const { getPlatformOverview } = require("../controllers/superAdminController");

router.use(authMiddleware);
router.get("/overview", roleMiddleware("super_admin"), getPlatformOverview);

module.exports = router;