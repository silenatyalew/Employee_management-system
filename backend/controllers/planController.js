const mongoose = require("mongoose");

const Plan = require("../models/Plan");
const { seedDefaultPlans } = require("../utils/defaultPlans");

// ---------- Small helpers ----------

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

const escapeRegex = (text) =>
  String(text).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Read one number from the request body. Returns { value } or { error }.
function readNumber(value, label, minimum) {
  const number = Number(value);

  if (value === "" || value === null || value === undefined) {
    return { error: `${label} is required.` };
  }

  if (Number.isNaN(number)) {
    return { error: `${label} must be a number.` };
  }

  if (number < minimum) {
    return { error: `${label} must be ${minimum} or more.` };
  }

  return { value: number };
}

// Accept "a, b" or ["a", "b"] and return a clean array of text.
function readFeatures(value) {
  if (Array.isArray(value)) {
    return value.map((item) => String(item).trim()).filter(Boolean);
  }

  if (typeof value === "string") {
    return value
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
  }

  return [];
}

// ---------- GET PLANS (company admin) ----------
exports.getPlans = async (req, res) => {
  try {
    await seedDefaultPlans(req.user.companyId);

    const plans = await Plan.find({ companyId: req.user.companyId }).sort({
      createdAt: 1,
    });

    return res.status(200).json({
      success: true,
      count: plans.length,
      plans,
    });
  } catch (error) {
    console.error("Get Plans Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve plans.",
    });
  }
};

// ---------- CREATE PLAN (company admin) ----------
exports.createPlan = async (req, res) => {
  try {
    const name = String(req.body.name || "").trim();

    if (!name) {
      return res.status(400).json({
        success: false,
        message: "Plan name is required.",
      });
    }

    // The same company cannot have two plans with the same name.
    const existing = await Plan.findOne({
      companyId: req.user.companyId,
      name: new RegExp(`^${escapeRegex(name)}$`, "i"),
    });

    if (existing) {
      return res.status(409).json({
        success: false,
        message: "A plan with this name already exists.",
      });
    }

    const monthlyPrice = readNumber(req.body.monthlyPrice ?? 0, "Monthly price", 0);
    if (monthlyPrice.error) {
      return res.status(400).json({ success: false, message: monthlyPrice.error });
    }

    const yearlyPrice = readNumber(req.body.yearlyPrice ?? 0, "Yearly price", 0);
    if (yearlyPrice.error) {
      return res.status(400).json({ success: false, message: yearlyPrice.error });
    }

    const maxEmployees = readNumber(
      req.body.maxEmployees ?? 5,
      "Maximum employees",
      1
    );
    if (maxEmployees.error) {
      return res.status(400).json({ success: false, message: maxEmployees.error });
    }

    const maxProjects = readNumber(
      req.body.maxProjects ?? 5,
      "Maximum projects",
      1
    );
    if (maxProjects.error) {
      return res.status(400).json({ success: false, message: maxProjects.error });
    }

    const storageLimit = readNumber(
      req.body.storageLimit ?? 1,
      "Storage limit",
      0
    );
    if (storageLimit.error) {
      return res.status(400).json({ success: false, message: storageLimit.error });
    }

    const status = req.body.status || "active";

    if (!["active", "inactive"].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Status must be active or inactive.",
      });
    }

    const plan = await Plan.create({
      companyId: req.user.companyId,
      name,
      description: String(req.body.description || "").trim(),
      monthlyPrice: monthlyPrice.value,
      yearlyPrice: yearlyPrice.value,
      maxEmployees: maxEmployees.value,
      maxProjects: maxProjects.value,
      storageLimit: storageLimit.value,
      features: readFeatures(req.body.features),
      status,
    });

    return res.status(201).json({
      success: true,
      message: "Plan created successfully.",
      plan,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "A plan with this name already exists.",
      });
    }

    console.error("Create Plan Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to create the plan.",
    });
  }
};

// ---------- UPDATE PLAN (company admin) ----------
exports.updatePlan = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid plan ID.",
      });
    }

    const plan = await Plan.findOne({
      _id: req.params.id,
      companyId: req.user.companyId,
    });

    if (!plan) {
      return res.status(404).json({
        success: false,
        message: "Plan not found.",
      });
    }

    if (req.body.name !== undefined) {
      const name = String(req.body.name).trim();

      if (!name) {
        return res.status(400).json({
          success: false,
          message: "Plan name cannot be empty.",
        });
      }

      const duplicate = await Plan.findOne({
        companyId: req.user.companyId,
        _id: { $ne: plan._id },
        name: new RegExp(`^${escapeRegex(name)}$`, "i"),
      });

      if (duplicate) {
        return res.status(409).json({
          success: false,
          message: "A plan with this name already exists.",
        });
      }

      plan.name = name;
    }

    if (req.body.description !== undefined) {
      plan.description = String(req.body.description || "").trim();
    }

    const numberFields = [
      ["monthlyPrice", "Monthly price", 0],
      ["yearlyPrice", "Yearly price", 0],
      ["maxEmployees", "Maximum employees", 1],
      ["maxProjects", "Maximum projects", 1],
      ["storageLimit", "Storage limit", 0],
    ];

    for (const [field, label, minimum] of numberFields) {
      if (req.body[field] === undefined) continue;

      const result = readNumber(req.body[field], label, minimum);

      if (result.error) {
        return res.status(400).json({
          success: false,
          message: result.error,
        });
      }

      plan[field] = result.value;
    }

    if (req.body.features !== undefined) {
      plan.features = readFeatures(req.body.features);
    }

    if (req.body.status !== undefined) {
      if (!["active", "inactive"].includes(req.body.status)) {
        return res.status(400).json({
          success: false,
          message: "Status must be active or inactive.",
        });
      }

      plan.status = req.body.status;
    }

    await plan.save();

    return res.status(200).json({
      success: true,
      message: "Plan updated successfully.",
      plan,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "A plan with this name already exists.",
      });
    }

    console.error("Update Plan Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update the plan.",
    });
  }
};

// ---------- DELETE PLAN (company admin) ----------
exports.deletePlan = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid plan ID.",
      });
    }

    // Subscription records keep a copy of the plan name, so they stay correct.
    const plan = await Plan.findOneAndDelete({
      _id: req.params.id,
      companyId: req.user.companyId,
    });

    if (!plan) {
      return res.status(404).json({
        success: false,
        message: "Plan not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Plan deleted successfully.",
    });
  } catch (error) {
    console.error("Delete Plan Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to delete the plan.",
    });
  }
};
