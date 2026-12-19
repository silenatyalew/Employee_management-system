const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const User = require("../models/User");
const { checkLimit } = require("../utils/subscriptionLimits");
const { logActivity } = require("../utils/activityLogger");

// ---------- Small helpers ----------

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

const escapeRegex = (text) =>
  String(text).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Roles that a company admin may create or assign.
const STAFF_ROLES = ["manager", "employee", "intern"];

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Check the fields of a new staff account.
// Returns an error message, or null when the data is correct.
function validateNewStaff({ fullName, email, password, role }) {
  if (!fullName || !String(fullName).trim()) {
    return "Full name is required.";
  }

  if (!email || !EMAIL_PATTERN.test(String(email).trim())) {
    return "A valid email is required.";
  }

  if (!password || String(password).length < 8) {
    return "Password must contain at least 8 characters.";
  }

  if (!STAFF_ROLES.includes(role)) {
    return "Role must be manager, employee, or intern.";
  }

  return null;
}

// Remove the password before sending a user to the browser.
// The model already hides it, but this makes the rule clear.
const publicUser = (user) => {
  const object = user.toObject ? user.toObject() : { ...user };
  delete object.password;
  return object;
};

// ---------- CREATE MANAGER, EMPLOYEE, OR INTERN ----------
exports.createStaff = async (req, res) => {
  try {
    const { fullName, email, password, role } = req.body;

    // A company admin can only be made during company registration.
    if (role === "company_admin") {
      return res.status(403).json({
        success: false,
        message: "You cannot create another company admin.",
      });
    }

    const error = validateNewStaff({ fullName, email, password, role });

    if (error) {
      return res.status(400).json({ success: false, message: error });
    }

    const cleanEmail = String(email).toLowerCase().trim();

    const existing = await User.findOne({ email: cleanEmail });

    if (existing) {
      return res.status(409).json({
        success: false,
        message: "Email already registered.",
      });
    }

    // Stop the company when it reached the employee limit of its plan.
    const limit = await checkLimit(req.user.companyId, "employees");

    if (limit) {
      return res.status(limit.status).json({
        success: false,
        code: limit.code,
        message: limit.message,
        limit: limit.limit,
        used: limit.used,
        planName: limit.planName,
      });
    }

    const hashedPassword = await bcrypt.hash(String(password), 12);

    const user = await User.create({
      companyId: req.user.companyId,
      fullName: String(fullName).trim(),
      email: cleanEmail,
      password: hashedPassword,
      role,
      status: "active",
      mustChangePassword: true,
    });

    await logActivity({
      companyId: req.user.companyId,
      userId: req.user.userId,
      action: "create_staff",
      entityType: "user",
      entityId: user._id,
      details: `${role} ${user.fullName} created.`,
    });

    return res.status(201).json({
      success: true,
      message: `${role} account created successfully.`,
      employee: publicUser(user),
    });
  } catch (error) {
    // A duplicate key can still happen when two requests arrive together.
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Email already registered.",
      });
    }

    console.error("Create Staff Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to create the account.",
    });
  }
};

// ---------- LIST COMPANY USERS ----------
exports.getStaff = async (req, res) => {
  try {
    const { search, role, status, sort } = req.query;

    // The company filter always comes from the token.
    const filter = { companyId: req.user.companyId };

    if (search && String(search).trim() !== "") {
      const pattern = new RegExp(escapeRegex(String(search).trim()), "i");
      filter.$or = [{ fullName: pattern }, { email: pattern }];
    }

    if (role) {
      if (!["company_admin", ...STAFF_ROLES].includes(role)) {
        return res.status(400).json({
          success: false,
          message: "Role must be company_admin, manager, employee, or intern.",
        });
      }

      filter.role = role;
    }

    // A manager uses this list only to pick project team members.
    // A team holds employees and interns, so a manager must not read
    // the company admin account or the other manager accounts.
    if (req.user.role === "manager") {
      const teamRoles = ["employee", "intern"];

      if (role && !teamRoles.includes(role)) {
        return res.status(403).json({
          success: false,
          message: "Managers may only see employees and interns.",
        });
      }

      filter.role = { $in: teamRoles };
    }

    if (status) {
      if (!["active", "inactive"].includes(status)) {
        return res.status(400).json({
          success: false,
          message: "Status must be active or inactive.",
        });
      }

      filter.status = status;
    }

    const sortOption =
      sort === "name"
        ? { fullName: 1 }
        : sort === "oldest"
        ? { createdAt: 1 }
        : { createdAt: -1 };

    const users = await User.find(filter).sort(sortOption).select("-password");

    return res.status(200).json({
      success: true,
      count: users.length,
      employees: users,
    });
  } catch (error) {
    console.error("Get Staff Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve accounts.",
    });
  }
};

// ---------- VIEW ONE USER ----------
exports.getStaffById = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID.",
      });
    }

    const user = await User.findOne({
      _id: req.params.id,
      companyId: req.user.companyId,
    }).select("-password");

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    return res.status(200).json({ success: true, employee: user });
  } catch (error) {
    console.error("Get Staff Member Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve the user.",
    });
  }
};

// ---------- UPDATE USER DETAILS ----------
exports.updateStaff = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID.",
      });
    }

    const user = await User.findOne({
      _id: req.params.id,
      companyId: req.user.companyId,
    }).select("+password");

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    if (req.body.role === "company_admin") {
      return res.status(403).json({
        success: false,
        message: "You cannot make a user a company admin.",
      });
    }

    // Admin accounts can change their name and email only.
    const targetIsAdmin = user.role === "company_admin";

    if (targetIsAdmin && req.body.role !== undefined) {
      return res.status(403).json({
        success: false,
        message: "The company admin role cannot be changed.",
      });
    }

    if (req.body.fullName !== undefined) {
      if (!String(req.body.fullName).trim()) {
        return res.status(400).json({
          success: false,
          message: "Full name cannot be empty.",
        });
      }

      user.fullName = String(req.body.fullName).trim();
    }

    if (req.body.email !== undefined) {
      const cleanEmail = String(req.body.email).toLowerCase().trim();

      if (!EMAIL_PATTERN.test(cleanEmail)) {
        return res.status(400).json({
          success: false,
          message: "A valid email is required.",
        });
      }

      const existing = await User.findOne({
        email: cleanEmail,
        _id: { $ne: user._id },
      });

      if (existing) {
        return res.status(409).json({
          success: false,
          message: "Email already registered.",
        });
      }

      user.email = cleanEmail;
    }

    if (req.body.role !== undefined) {
      if (!STAFF_ROLES.includes(req.body.role)) {
        return res.status(400).json({
          success: false,
          message: "Role must be manager, employee, or intern.",
        });
      }

      if (String(user._id) === String(req.user.userId)) {
        return res.status(403).json({
          success: false,
          message: "You cannot change your own role.",
        });
      }

      user.role = req.body.role;
    }

    if (req.body.password !== undefined) {
      if (targetIsAdmin) {
        return res.status(403).json({
          success: false,
          message: "Admin passwords cannot be reset here. Use Settings.",
        });
      }

      if (String(req.body.password).length < 8) {
        return res.status(400).json({
          success: false,
          message: "Password must contain at least 8 characters.",
        });
      }

      user.password = await bcrypt.hash(String(req.body.password), 12);
    }

    await user.save();

    return res.status(200).json({
      success: true,
      message: "User updated successfully.",
      employee: publicUser(user),
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Email already registered.",
      });
    }

    console.error("Update Staff Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update the user.",
    });
  }
};

// ---------- ACTIVATE OR DEACTIVATE ----------
exports.changeStaffStatus = async (req, res) => {
  try {
    const { status } = req.body;

    if (!["active", "inactive"].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Status must be active or inactive.",
      });
    }

    if (!isValidId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID.",
      });
    }

    // A user must not lock themselves out of the system.
    if (String(req.params.id) === String(req.user.userId)) {
      return res.status(400).json({
        success: false,
        message: "You cannot change your own account status.",
      });
    }

    const user = await User.findOne({
      _id: req.params.id,
      companyId: req.user.companyId,
    }).select("-password");

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    if (user.role === "company_admin") {
      return res.status(403).json({
        success: false,
        message: "A company admin account cannot be deactivated here.",
      });
    }

    user.status = status;
    await user.save();

    return res.status(200).json({
      success: true,
      message:
        status === "active"
          ? "Account activated successfully."
          : "Account deactivated successfully.",
      employee: publicUser(user),
    });
  } catch (error) {
    console.error("Change Staff Status Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to change the account status.",
    });
  }
};

// ---------- DELETE USER ----------
exports.deleteStaff = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID.",
      });
    }

    // A user must not delete their own account.
    if (String(req.params.id) === String(req.user.userId)) {
      return res.status(403).json({
        success: false,
        message: "You cannot delete your own account.",
      });
    }

    const user = await User.findOne({
      _id: req.params.id,
      companyId: req.user.companyId,
    }).select("-password");

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    // The company admin account must always remain.
    if (user.role === "company_admin") {
      return res.status(403).json({
        success: false,
        message: "The company admin account cannot be deleted.",
      });
    }

    await User.deleteOne({ _id: user._id, companyId: req.user.companyId });

    return res.status(200).json({
      success: true,
      message: "Employee deleted successfully.",
    });
  } catch (error) {
    console.error("Delete Staff Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to delete the employee.",
    });
  }
};
