const Company = require("../models/Company");
const User = require("../models/User");
const crypto = require("crypto");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

// COMPANY REGISTRATION
exports.register = async (req, res) => {
  try {
    const {
      companyName,
      adminName,
      email,
      password,
      confirmPassword,
    } = req.body;

    if (!companyName || !adminName || !email || !password || !confirmPassword) {
      return res.status(400).json({
        success: false,
        message: "All fields are required.",
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        success: false,
        message: "Password must contain at least 8 characters.",
      });
    }

    if (password !== confirmPassword) {
      return res.status(400).json({
        success: false,
        message: "Passwords do not match.",
      });
    }

    const existingUser = await User.findOne({
      email: email.toLowerCase().trim(),
    });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "Email already registered.",
      });
    }

    const company = await Company.create({
      companyName,
    });

    const hashedPassword = await bcrypt.hash(password, 12);

    await User.create({
      companyId: company._id,
      fullName: adminName,
      email: email.toLowerCase().trim(),
      password: hashedPassword,
      role: "company_admin",
    });

    return res.status(201).json({
      success: true,
      message: "Company registered successfully.",
    });

  } catch (error) {
    console.error("Registration Error:", error);

    return res.status(500).json({
      success: false,
      message: "Registration failed.",
    });
  }
};

// USER LOGIN
exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required.",
      });
    }

    const user = await User.findOne({
      email: email.toLowerCase().trim(),
    })
      .select("+password")
      .populate("companyId");

    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
    }

    if (
      user.status !== "active" ||
      !user.companyId ||
      user.companyId.status !== "active"
    ) {
      return res.status(403).json({
        success: false,
        message: "Account or company is inactive.",
      });
    }

    if (!process.env.JWT_SECRET) {
      throw new Error("JWT_SECRET is missing from .env file.");
    }

    const token = jwt.sign(
      {
        userId: user._id,
        companyId: user.companyId._id,
        role: user.role,
      },
      process.env.JWT_SECRET,
      { expiresIn: "1d" }
    );

    return res.status(200).json({
      success: true,
      message: "Login successful.",
      token,
      user: {
        id: user._id,
        companyId: user.companyId._id,
        companyName: user.companyId.companyName,
        companyLogo: user.companyId.logo || "",
        fullName: user.fullName,
        email: user.email,
        phone: user.phone || "",
        avatar: user.avatar || "",
        role: user.role,
        mustChangePassword: Boolean(user.mustChangePassword),
      },
    });

  } catch (error) {
    console.error("Login Error:", error);

    return res.status(500).json({
      success: false,
      message: "Login failed.",
    });
  }
};

// FORGOT PASSWORD
// Create a reset link when the email belongs to a user.
// The answer is always the same, so nobody can check which emails exist.
exports.forgotPassword = async (req, res) => {
  try {
    const email = String(req.body.email || "").toLowerCase().trim();

    if (!email) {
      return res.status(400).json({
        success: false,
        message: "Email is required.",
      });
    }

    const genericMessage =
      "If this email is registered, a password reset link has been created.";

    const user = await User.findOne({ email });

    if (!user) {
      return res.status(200).json({ success: true, message: genericMessage });
    }

    const rawToken = crypto.randomBytes(32).toString("hex");

    user.resetPasswordToken = crypto
      .createHash("sha256")
      .update(rawToken)
      .digest("hex");
    user.resetPasswordExpire = new Date(Date.now() + 30 * 60 * 1000); // 30 minutes
    await user.save();

    const clientUrl = (process.env.CLIENT_URL || "http://localhost:5173").replace(
      /\/$/,
      ""
    );
    const resetUrl = `${clientUrl}/reset-password?token=${rawToken}`;

    // No email service is connected yet, so the link is printed in the server console.
    console.log(`Password reset link for ${email}: ${resetUrl}`);

    const response = { success: true, message: genericMessage };

    // In local development, also return the link so the flow can be tested.
    if (process.env.NODE_ENV !== "production") {
      response.resetUrl = resetUrl;
    }

    return res.status(200).json(response);
  } catch (error) {
    console.error("Forgot Password Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to create the password reset link.",
    });
  }
};

// RESET PASSWORD
// Accept a valid, unexpired token and save the new password.
exports.resetPassword = async (req, res) => {
  try {
    const { token, newPassword } = req.body;

    if (!token || !newPassword) {
      return res.status(400).json({
        success: false,
        message: "Token and new password are required.",
      });
    }

    if (String(newPassword).length < 8) {
      return res.status(400).json({
        success: false,
        message: "Password must contain at least 8 characters.",
      });
    }

    const hashedToken = crypto
      .createHash("sha256")
      .update(String(token))
      .digest("hex");

    const user = await User.findOne({
      resetPasswordToken: hashedToken,
      resetPasswordExpire: { $gt: new Date() },
    });

    if (!user) {
      return res.status(400).json({
        success: false,
        message: "The reset link is invalid or has expired.",
      });
    }

    user.password = await bcrypt.hash(String(newPassword), 12);
    user.resetPasswordToken = undefined;
    user.resetPasswordExpire = undefined;
    user.mustChangePassword = false;
    await user.save();

    return res.status(200).json({
      success: true,
      message: "Password reset successfully. You can now sign in.",
    });
  } catch (error) {
    console.error("Reset Password Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to reset the password.",
    });
  }
};

// Helper: the fields that are safe to send to the browser.
function publicProfile(user) {
  return {
    id: user._id,
    fullName: user.fullName,
    email: user.email,
    phone: user.phone || "",
    avatar: user.avatar || "",
    role: user.role,
    status: user.status,
  };
}

// GET OWN PROFILE (any logged-in user)
exports.getProfile = async (req, res) => {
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

    return res.status(200).json({
      success: true,
      profile: publicProfile(user),
    });
  } catch (error) {
    console.error("Get Profile Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to load the profile.",
    });
  }
};

// UPDATE OWN PROFILE (any logged-in user)
// Only name, email, phone and photo can change here. Roles stay the same.
exports.updateProfile = async (req, res) => {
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

    if (req.body.fullName !== undefined) {
      const cleanName = String(req.body.fullName).trim();

      if (!cleanName) {
        return res.status(400).json({
          success: false,
          message: "Full name cannot be empty.",
        });
      }

      if (cleanName.length > 80) {
        return res.status(400).json({
          success: false,
          message: "Full name is too long.",
        });
      }

      user.fullName = cleanName;
    }

    if (req.body.email !== undefined) {
      const cleanEmail = String(req.body.email).toLowerCase().trim();
      const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

      if (!emailPattern.test(cleanEmail)) {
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

    if (req.body.phone !== undefined) {
      const cleanPhone = String(req.body.phone).trim();

      if (cleanPhone.length > 30) {
        return res.status(400).json({
          success: false,
          message: "Phone number is too long.",
        });
      }

      user.phone = cleanPhone;
    }

    if (req.body.avatar !== undefined) {
      const avatar = String(req.body.avatar);

      if (avatar === "") {
        user.avatar = "";
      } else if (!avatar.startsWith("data:image/")) {
        return res.status(400).json({
          success: false,
          message: "The photo must be an image.",
        });
      } else if (avatar.length > 600000) {
        return res.status(413).json({
          success: false,
          message: "The photo is too large. Use a file under 400 KB.",
        });
      } else {
        user.avatar = avatar;
      }
    }

    await user.save();

    return res.status(200).json({
      success: true,
      message: "Profile updated successfully.",
      profile: publicProfile(user),
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Email already registered.",
      });
    }

    console.error("Update Profile Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update the profile.",
    });
  }
};

// CHANGE OWN PASSWORD (any logged-in user)
exports.changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: "Current and new passwords are required.",
      });
    }

    if (String(newPassword).length < 8) {
      return res.status(400).json({
        success: false,
        message: "Password must contain at least 8 characters.",
      });
    }

    const user = await User.findById(req.user.userId).select("+password");

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    const isMatch = await bcrypt.compare(String(currentPassword), user.password);

    if (!isMatch) {
      return res.status(400).json({
        success: false,
        message: "Current password is incorrect.",
      });
    }

    user.password = await bcrypt.hash(String(newPassword), 12);
    user.mustChangePassword = false;
    await user.save();

    return res.status(200).json({
      success: true,
      message: "Password changed successfully.",
    });
  } catch (error) {
    console.error("Change Password Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to change the password.",
    });
  }
};