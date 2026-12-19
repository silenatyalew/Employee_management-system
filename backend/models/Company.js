const mongoose = require("mongoose");

// The switches of the Notifications tab.
const notificationSettingsSchema = new mongoose.Schema(
  {
    email: { type: Boolean, default: true },
    task: { type: Boolean, default: true },
    project: { type: Boolean, default: true },
    subscription: { type: Boolean, default: false },
    system: { type: Boolean, default: true },
  },
  { _id: false }
);

// The choices of the Preferences tab.
const preferenceSettingsSchema = new mongoose.Schema(
  {
    language: {
      type: String,
      enum: ["English", "Amharic"],
      default: "English",
    },
    timezone: {
      type: String,
      enum: ["Africa/Addis_Ababa", "UTC", "Europe/London", "America/New_York"],
      default: "Africa/Addis_Ababa",
    },
    dateFormat: {
      type: String,
      enum: ["DD/MM/YYYY", "MM/DD/YYYY", "YYYY-MM-DD"],
      default: "DD/MM/YYYY",
    },
    theme: {
      type: String,
      enum: ["Light", "Dark"],
      default: "Light",
    },
  },
  { _id: false }
);

const companySchema = new mongoose.Schema(
  {
    companyName: {
      type: String,
      required: true,
      trim: true,
    },

    // Short text about what the company does.
    description: {
      type: String,
      default: "",
      trim: true,
    },

    // Company logo, saved as a small data URL image. Empty until the admin uploads one.
    logo: {
      type: String,
      default: "",
    },

    // These fields are empty until the admin saves the Company Profile tab.
    email: {
      type: String,
      default: "",
      trim: true,
      lowercase: true,
    },

    phone: {
      type: String,
      default: "",
      trim: true,
    },

    website: {
      type: String,
      default: "",
      trim: true,
    },

    address: {
      type: String,
      default: "",
      trim: true,
    },

    notifications: {
      type: notificationSettingsSchema,
      default: () => ({}),
    },

    preferences: {
      type: preferenceSettingsSchema,
      default: () => ({}),
    },

    subscriptionPlan: {
      type: String,
      enum: ["free", "basic", "professional", "enterprise", "premium"],
      default: "free",
    },

    status: {
      type: String,
      enum: ["active", "inactive"],
      default: "active",
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Company", companySchema);
