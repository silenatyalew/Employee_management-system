const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authmiddleware");
const { createRateLimiter } = require("../middleware/rateLimitMiddleware");

const {
  register,
  login,
  forgotPassword,
  resetPassword,
  changePassword,
  getProfile,
  updateProfile,
} = require("../controllers/authcontroller");

// Limit repeated attempts to slow down password guessing.
const loginLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: "Too many login attempts. Please wait 15 minutes and try again.",
});

const registerLimiter = createRateLimiter({
  windowMs: 60 * 60 * 1000,
  max: 10,
  message: "Too many registration requests. Please try again later.",
});

const forgotPasswordLimiter = createRateLimiter({
  windowMs: 60 * 60 * 1000,
  max: 5,
  message: "Too many reset requests. Please wait one hour and try again.",
});

router.post("/register", registerLimiter, register);
router.post("/login", loginLimiter, login);
router.post("/forgot-password", forgotPasswordLimiter, forgotPassword);
router.post("/reset-password", loginLimiter, resetPassword);

// Read and change the logged-in user's own profile.
router.get("/profile", authMiddleware, getProfile);
router.patch("/profile", authMiddleware, updateProfile);

// Change the logged-in user's own password.
router.post("/change-password", authMiddleware, changePassword);

module.exports = router;
