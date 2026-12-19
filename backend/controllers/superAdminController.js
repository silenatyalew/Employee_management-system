const Company = require("../models/Company");
const User = require("../models/User");
const Project = require("../models/Project");
const Task = require("../models/Task");
const Subscription = require("../models/Subscription");

exports.getPlatformOverview = async (req, res) => {
  try {
    const companies = await Company.countDocuments();
    const users = await User.countDocuments();
    const projects = await Project.countDocuments();
    const tasks = await Task.countDocuments();
    const activeSubscriptions = await Subscription.countDocuments({
      status: { $in: ["active", "trial"] },
    });

    const companyList = await Company.find({}).select("companyName status subscriptionPlan createdAt").sort({ createdAt: -1 }).limit(50);

    return res.status(200).json({
      success: true,
      stats: { companies, users, projects, tasks, activeSubscriptions },
      companies: companyList,
    });
  } catch (error) {
    console.error("Super Admin Overview Error:", error);
    return res.status(500).json({ success: false, message: "Failed to load platform overview." });
  }
};