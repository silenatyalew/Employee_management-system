
const mongoose = require("mongoose");

// The switches of the Notifications tab. Each user has their own copy.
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

// The choices of the Appearance tab. Each user has their own copy.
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

const userSchema = new mongoose.Schema(
  {
    companyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Company",
      required: true,
    },

    fullName: {
      type: String,
      required: true,
      trim: true,
    },

    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },

    password: {
      type: String,
      required: true,
      select: false,
    },

    role: {
      type: String,
      enum: ["super_admin", "company_admin", "manager", "employee", "intern"],
      default: "employee",
    },

    // True when the user must change the password before using the app.
    mustChangePassword: {
      type: Boolean,
      default: false,
    },

    // Used by the forgot-password flow. The token is stored as a hash.
    resetPasswordToken: {
      type: String,
      select: false,
    },

    resetPasswordExpire: {
      type: Date,
      select: false,
    },

    department: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Department",
      default: null,
    },

    status: {
      type: String,
      enum: ["active", "inactive"],
      default: "active",
    },

    // Optional contact phone of this user.
    phone: {
      type: String,
      default: "",
      trim: true,
    },

    // Profile photo as a small data URL.
    avatar: {
      type: String,
      default: "",
    },

    notifications: {
      type: notificationSettingsSchema,
      default: () => ({}),
    },

    preferences: {
      type: preferenceSettingsSchema,
      default: () => ({}),
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("User", userSchema);
