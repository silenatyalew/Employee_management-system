const User = require("../models/User");

// ---------- Small helpers ----------

const NOTIFICATION_KEYS = ["email", "task", "project", "subscription", "system"];

const LANGUAGES = ["English", "Amharic"];

const TIMEZONES = [
  "Africa/Addis_Ababa",
  "UTC",
  "Europe/London",
  "America/New_York",
];

const DATE_FORMATS = ["DD/MM/YYYY", "MM/DD/YYYY", "YYYY-MM-DD"];

const THEMES = ["Light", "Dark"];

// These values are used when an old user record has no settings yet.
const defaultNotifications = {
  email: true,
  task: true,
  project: true,
  subscription: false,
  system: true,
};

const defaultPreferences = {
  language: "English",
  timezone: "Africa/Addis_Ababa",
  dateFormat: "DD/MM/YYYY",
  theme: "Light",
};

// Build the JSON shape that the Settings page reads.
function publicSettings(user) {
  const notifications = { ...defaultNotifications };
  const preferences = { ...defaultPreferences };

  NOTIFICATION_KEYS.forEach((key) => {
    if (typeof user.notifications?.[key] === "boolean") {
      notifications[key] = user.notifications[key];
    }
  });

  Object.keys(defaultPreferences).forEach((key) => {
    if (user.preferences?.[key]) {
      preferences[key] = user.preferences[key];
    }
  });

  return { notifications, preferences };
}

// ---------- GET MY SETTINGS (any logged-in user) ----------
exports.getMySettings = async (req, res) => {
  try {
    // The user ID comes from the token, never from the browser.
    const user = await User.findOne({
      _id: req.user.userId,
      companyId: req.user.companyId,
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    return res.status(200).json({
      success: true,
      settings: publicSettings(user),
    });
  } catch (error) {
    console.error("Get Settings Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to load the settings.",
    });
  }
};

// ---------- UPDATE MY SETTINGS (any logged-in user) ----------
// Only the logged-in user's own record is changed.
exports.updateMySettings = async (req, res) => {
  try {
    const user = await User.findOne({
      _id: req.user.userId,
      companyId: req.user.companyId,
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    const { notifications, preferences } = req.body;

    // ----- Notifications tab -----
    if (notifications !== undefined) {
      if (
        typeof notifications !== "object" ||
        notifications === null ||
        Array.isArray(notifications)
      ) {
        return res.status(400).json({
          success: false,
          message: "Notifications must be an object.",
        });
      }

      for (const key of Object.keys(notifications)) {
        if (!NOTIFICATION_KEYS.includes(key)) {
          return res.status(400).json({
            success: false,
            message: `Unknown notification setting: ${key}.`,
          });
        }

        if (typeof notifications[key] !== "boolean") {
          return res.status(400).json({
            success: false,
            message: `Notification setting ${key} must be true or false.`,
          });
        }
      }
    }

    // ----- Appearance tab -----
    if (preferences !== undefined) {
      if (
        typeof preferences !== "object" ||
        preferences === null ||
        Array.isArray(preferences)
      ) {
        return res.status(400).json({
          success: false,
          message: "Preferences must be an object.",
        });
      }

      const allowed = {
        language: LANGUAGES,
        timezone: TIMEZONES,
        dateFormat: DATE_FORMATS,
        theme: THEMES,
      };

      for (const key of Object.keys(preferences)) {
        if (!Object.prototype.hasOwnProperty.call(allowed, key)) {
          return res.status(400).json({
            success: false,
            message: `Unknown preference: ${key}.`,
          });
        }

        if (!allowed[key].includes(preferences[key])) {
          return res.status(400).json({
            success: false,
            message: `The value of ${key} is not allowed.`,
          });
        }
      }
    }

    // ----- Save the checked values -----
    if (notifications !== undefined) {
      if (!user.notifications) user.notifications = {};

      NOTIFICATION_KEYS.forEach((key) => {
        if (notifications[key] !== undefined) {
          user.notifications[key] = notifications[key];
        }
      });
    }

    if (preferences !== undefined) {
      if (!user.preferences) user.preferences = {};

      Object.keys(preferences).forEach((key) => {
        user.preferences[key] = preferences[key];
      });
    }

    await user.save();

    return res.status(200).json({
      success: true,
      message: "Settings updated successfully.",
      settings: publicSettings(user),
    });
  } catch (error) {
    console.error("Update Settings Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update the settings.",
    });
  }
};
