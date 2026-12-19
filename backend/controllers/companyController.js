const Company = require("../models/Company");

// ---------- Small helpers ----------

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const TEXT_LIMIT = 200;

// The logo is a data URL image. This limit keeps the company document small.
const LOGO_LIMIT = 800000;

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

// These values are used when an old company record has no settings yet.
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
function publicCompany(company) {
  const notifications = { ...defaultNotifications };
  const preferences = { ...defaultPreferences };

  NOTIFICATION_KEYS.forEach((key) => {
    if (typeof company.notifications?.[key] === "boolean") {
      notifications[key] = company.notifications[key];
    }
  });

  Object.keys(defaultPreferences).forEach((key) => {
    if (company.preferences?.[key]) {
      preferences[key] = company.preferences[key];
    }
  });

  return {
    _id: company._id,
    companyName: company.companyName,
    description: company.description || "",
    email: company.email || "",
    phone: company.phone || "",
    website: company.website || "",
    address: company.address || "",
    logo: company.logo || "",
    subscriptionPlan: company.subscriptionPlan,
    status: company.status,
    notifications,
    preferences,
  };
}

// A text field must be a string and must not be too long.
// Returns an error message, or null when the value is correct.
function checkText(value, label) {
  if (typeof value !== "string") {
    return `${label} must be text.`;
  }

  if (value.trim().length > TEXT_LIMIT) {
    return `${label} must contain at most ${TEXT_LIMIT} characters.`;
  }

  return null;
}

// ---------- GET COMPANY SETTINGS (company admin) ----------
exports.getCompany = async (req, res) => {
  try {
    // The company ID comes from the token, never from the browser.
    const company = await Company.findById(req.user.companyId);

    if (!company) {
      return res.status(404).json({
        success: false,
        message: "Company not found.",
      });
    }

    return res.status(200).json({
      success: true,
      company: publicCompany(company),
    });
  } catch (error) {
    console.error("Get Company Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve the company.",
    });
  }
};

// ---------- UPDATE COMPANY SETTINGS (company admin) ----------
exports.updateCompany = async (req, res) => {
  try {
    const company = await Company.findById(req.user.companyId);

    if (!company) {
      return res.status(404).json({
        success: false,
        message: "Company not found.",
      });
    }

    const {
      companyName,
      description,
      email,
      phone,
      website,
      address,
      notifications,
      preferences,
      logo,
    } = req.body;

    // ----- Company Profile tab -----
    if (companyName !== undefined) {
      if (typeof companyName !== "string" || !companyName.trim()) {
        return res.status(400).json({
          success: false,
          message: "Company name cannot be empty.",
        });
      }

      const error = checkText(companyName, "Company name");

      if (error) {
        return res.status(400).json({ success: false, message: error });
      }
    }

    if (email !== undefined) {
      if (typeof email !== "string") {
        return res.status(400).json({
          success: false,
          message: "Company email must be text.",
        });
      }

      // The email may stay empty. If it is filled, it must look like an email.
      if (email.trim() && !EMAIL_PATTERN.test(email.trim())) {
        return res.status(400).json({
          success: false,
          message: "A valid company email is required.",
        });
      }
    }

    for (const [value, label] of [
      [description, "Description"],
      [phone, "Phone number"],
      [website, "Website"],
      [address, "Address"],
    ]) {
      if (value === undefined) continue;

      const error = checkText(value, label);

      if (error) {
        return res.status(400).json({ success: false, message: error });
      }
    }

    // ----- Company logo (a small data URL image) -----
    if (logo !== undefined) {
      if (typeof logo !== "string") {
        return res.status(400).json({
          success: false,
          message: "The logo must be an image.",
        });
      }

      // An empty text removes the logo.
      if (logo && !logo.startsWith("data:image/")) {
        return res.status(400).json({
          success: false,
          message: "The logo must be an image file.",
        });
      }

      if (logo.length > LOGO_LIMIT) {
        return res.status(400).json({
          success: false,
          message: "The logo is too large. Use an image under 400 KB.",
        });
      }
    }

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

    // ----- Preferences tab -----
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
    if (companyName !== undefined) company.companyName = companyName.trim();
    if (description !== undefined) company.description = description.trim();
    if (email !== undefined) company.email = email.trim().toLowerCase();
    if (phone !== undefined) company.phone = phone.trim();
    if (website !== undefined) company.website = website.trim();
    if (address !== undefined) company.address = address.trim();
    if (logo !== undefined) company.logo = logo;

    if (notifications !== undefined) {
      if (!company.notifications) company.notifications = {};

      NOTIFICATION_KEYS.forEach((key) => {
        if (notifications[key] !== undefined) {
          company.notifications[key] = notifications[key];
        }
      });
    }

    if (preferences !== undefined) {
      if (!company.preferences) company.preferences = {};

      Object.keys(preferences).forEach((key) => {
        company.preferences[key] = preferences[key];
      });
    }

    await company.save();

    return res.status(200).json({
      success: true,
      message: "Company settings updated successfully.",
      company: publicCompany(company),
    });
  } catch (error) {
    console.error("Update Company Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update the company.",
    });
  }
};
