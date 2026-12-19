const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authmiddleware");

const {
  getMySettings,
  updateMySettings,
} = require("../controllers/settingsController");

// Every logged-in user can read and change their own settings.
// Company settings stay in companyRoutes.js and stay with the company admin.
router.use(authMiddleware);

router.get("/", getMySettings);
router.patch("/", updateMySettings);

module.exports = router;
