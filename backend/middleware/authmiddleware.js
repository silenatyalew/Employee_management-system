
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");

const User = require("../models/User");
const Company = require("../models/Company");

const authMiddleware = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    // 1. Check authorization header
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        message: "Access denied. No token provided.",
      });
    }

    const token = authHeader.split(" ")[1];

    // 2. Verify token
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    if (
      !decoded.userId ||
      !decoded.companyId ||
      !mongoose.isValidObjectId(decoded.userId) ||
      !mongoose.isValidObjectId(decoded.companyId)
    ) {
      return res.status(401).json({
        success: false,
        message: "Invalid authentication token.",
      });
    }

    // 3. Find user
    const user = await User.findById(decoded.userId);

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "User account not found.",
      });
    }

    // 4. Check user status
    if (user.status !== "active") {
      return res.status(403).json({
        success: false,
        message: "Your account is inactive.",
      });
    }

    // 5. Verify user belongs to token company
    if (user.companyId.toString() !== decoded.companyId) {
      return res.status(403).json({
        success: false,
        message: "Company access denied.",
      });
    }

    // 6. Find company
    const company = await Company.findById(decoded.companyId);

    if (!company || company.status !== "active") {
      return res.status(403).json({
        success: false,
        message: "Your company account is inactive.",
      });
    }

    // 7. Attach authenticated user
    req.user = {
      userId: user._id.toString(),
      companyId: company._id.toString(),
      fullName: user.fullName,
      email: user.email,
      role: user.role,
    };

    next();

  } catch (error) {
    console.error("Authentication Error:", error.message);

    return res.status(401).json({
      success: false,
      message: "Invalid or expired token. Please log in again.",
    });
  }
};

module.exports = authMiddleware;
