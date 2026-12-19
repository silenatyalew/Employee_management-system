const ActivityLog = require("../models/ActivityLog");

async function logActivity({ companyId, userId, action, entityType, entityId, details }) {
  try {
    await ActivityLog.create({
      companyId,
      userId: userId || null,
      action,
      entityType: entityType || "",
      entityId: entityId || null,
      details: details || "",
    });
  } catch (error) {
    console.error("Activity log failed:", error.message);
  }
}

module.exports = { logActivity };