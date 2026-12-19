const ActivityLog = require("../models/ActivityLog");

exports.getActivityLogs = async (req, res) => {
  try {
    const limit = Math.min(parseInt(req.query.limit || "50", 10), 200);
    const logs = await ActivityLog.find({ companyId: req.user.companyId })
      .populate("userId", "fullName email role")
      .sort({ createdAt: -1 })
      .limit(limit);

    return res.status(200).json({ success: true, count: logs.length, logs });
  } catch (error) {
    console.error("Get Activity Logs Error:", error);
    return res.status(500).json({ success: false, message: "Failed to load activity logs." });
  }
};