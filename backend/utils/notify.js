const Notification = require("../models/Notification");

// Create one notification for one user.
// It never throws: a failed notification must not fail the main request.
async function notify({ companyId, userId, title, message, type = "info" }) {
  try {
    if (!companyId || !userId) return null;

    return await Notification.create({
      companyId,
      userId,
      title: String(title).slice(0, 120),
      message: String(message).slice(0, 500),
      type,
      isRead: false,
    });
  } catch (error) {
    console.error("Notification Error:", error.message);
    return null;
  }
}

module.exports = { notify };
