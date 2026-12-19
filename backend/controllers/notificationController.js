
const Notification = require("../models/Notification");
const User = require("../models/User");

// GET ALL NOTIFICATIONS
exports.getNotifications = async (req, res) => {
  try {
    const notifications = await Notification.find({
      companyId: req.user.companyId,
      userId: req.user.userId,
    }).sort({ createdAt: -1 });

    const unreadCount = await Notification.countDocuments({
      companyId: req.user.companyId,
      userId: req.user.userId,
      isRead: false,
    });

    res.status(200).json({
      success: true,
      unreadCount,
      notifications,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to retrieve notifications.",
    });
  }
};

// MARK ONE NOTIFICATION AS READ
exports.markAsRead = async (req, res) => {
  try {
    const notification = await Notification.findOneAndUpdate(
      {
        _id: req.params.id,
        companyId: req.user.companyId,
        userId: req.user.userId,
      },
      { isRead: true },
      { new: true }
    );

    if (!notification) {
      return res.status(404).json({
        success: false,
        message: "Notification not found.",
      });
    }

    res.status(200).json({
      success: true,
      message: "Notification marked as read.",
      notification,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to update notification.",
    });
  }
};

// MARK ALL AS READ
exports.markAllAsRead = async (req, res) => {
  try {
    await Notification.updateMany(
      {
        companyId: req.user.companyId,
        userId: req.user.userId,
        isRead: false,
      },
      { isRead: true }
    );

    res.status(200).json({
      success: true,
      message: "All notifications marked as read.",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to update notifications.",
    });
  }
};

// CREATE A NOTIFICATION FOR THE COMPANY (company admin only)
exports.createNotification = async (req, res) => {
  try {
    const { title, message, type, audience } = req.body;

    if (typeof title !== "string" || !title.trim()) {
      return res.status(400).json({
        success: false,
        message: "A notification title is required.",
      });
    }

    if (typeof message !== "string" || !message.trim()) {
      return res.status(400).json({
        success: false,
        message: "A notification message is required.",
      });
    }

    if (title.trim().length > 120) {
      return res.status(400).json({
        success: false,
        message: "The title must contain at most 120 characters.",
      });
    }

    if (message.trim().length > 500) {
      return res.status(400).json({
        success: false,
        message: "The message must contain at most 500 characters.",
      });
    }

    const allowedTypes = ["info", "success", "warning", "task", "project"];
    const safeType = allowedTypes.includes(type) ? type : "info";

    // Pick the users of this company who must receive the notification.
    const filter = {
      companyId: req.user.companyId,
      status: "active",
    };

    if (audience === "managers") {
      filter.role = "manager";
    } else if (audience === "employees") {
      filter.role = { $in: ["employee", "intern"] };
    }

    const users = await User.find(filter).select("_id");

    if (users.length === 0) {
      return res.status(400).json({
        success: false,
        message: "No active users were found for this choice.",
      });
    }

    const documents = users.map((user) => ({
      companyId: req.user.companyId,
      userId: user._id,
      title: title.trim(),
      message: message.trim(),
      type: safeType,
      isRead: false,
    }));

    await Notification.insertMany(documents);

    return res.status(201).json({
      success: true,
      message: `Notification sent to ${documents.length} users.`,
      count: documents.length,
    });
  } catch (error) {
    console.error("Create Notification Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to send the notification.",
    });
  }
};

// DELETE ONE NOTIFICATION
exports.deleteNotification = async (req, res) => {
  try {
    const notification = await Notification.findOneAndDelete({
      _id: req.params.id,
      companyId: req.user.companyId,
      userId: req.user.userId,
    });

    if (!notification) {
      return res.status(404).json({
        success: false,
        message: "Notification not found.",
      });
    }

    res.status(200).json({
      success: true,
      message: "Notification deleted successfully.",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to delete notification.",
    });
  }
};
