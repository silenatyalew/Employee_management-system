
const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authmiddleware");
const roleMiddleware = require("../middleware/roleMiddleware");

const {
  getNotifications,
  markAsRead,
  markAllAsRead,
  deleteNotification,
  createNotification,
} = require("../controllers/notificationController");

// All notification routes require login
router.use(authMiddleware);

router.get("/", getNotifications);

// Only the company admin can send a notification to the team.
router.post("/", roleMiddleware("company_admin"), createNotification);

router.patch("/read-all", markAllAsRead);

router.patch("/:id/read", markAsRead);

router.delete("/:id", deleteNotification);

module.exports = router;
