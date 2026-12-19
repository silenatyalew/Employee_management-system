
const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authmiddleware");
const roleMiddleware = require("../middleware/roleMiddleware");

// Test authenticated user
router.get("/profile", authMiddleware, (req, res) => {
  res.status(200).json({
    success: true,
    message: "Authentication successful!",
    user: req.user,
  });
});

// Admin only
router.get(
  "/admin",
  authMiddleware,
  roleMiddleware("company_admin"),
  (req, res) => {
    res.status(200).json({
      success: true,
      message: "Welcome Company Admin!",
    });
  }
);

// Admin and Manager
router.get(
  "/manager",
  authMiddleware,
  roleMiddleware("company_admin", "manager"),
  (req, res) => {
    res.status(200).json({
      success: true,
      message: "Welcome Admin or Manager!",
    });
  }
);

module.exports = router;
