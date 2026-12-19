const mongoose = require("mongoose");

const Department = require("../models/Department");
const User = require("../models/User");

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

exports.getDepartments = async (req, res) => {
  try {
    const departments = await Department.find({ companyId: req.user.companyId })
      .populate("manager", "fullName email role")
      .sort({ name: 1 });

    return res.status(200).json({ success: true, count: departments.length, departments });
  } catch (error) {
    console.error("Get Departments Error:", error);
    return res.status(500).json({ success: false, message: "Failed to load departments." });
  }
};

exports.createDepartment = async (req, res) => {
  try {
    const { name, description, manager } = req.body;

    if (!name || !String(name).trim()) {
      return res.status(400).json({ success: false, message: "Department name is required." });
    }

    let managerId = null;
    if (manager) {
      if (!isValidId(manager)) {
        return res.status(400).json({ success: false, message: "Invalid manager ID." });
      }
      const managerUser = await User.findOne({
        _id: manager,
        companyId: req.user.companyId,
        role: { $in: ["manager", "company_admin"] },
        status: "active",
      });
      if (!managerUser) {
        return res.status(400).json({ success: false, message: "Active manager not found." });
      }
      managerId = managerUser._id;
    }

    const department = await Department.create({
      companyId: req.user.companyId,
      name: String(name).trim(),
      description: description || "",
      manager: managerId,
    });

    const populated = await Department.findById(department._id).populate(
      "manager",
      "fullName email role"
    );

    return res.status(201).json({ success: true, message: "Department created.", department: populated });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ success: false, message: "Department name already exists." });
    }
    console.error("Create Department Error:", error);
    return res.status(500).json({ success: false, message: "Failed to create department." });
  }
};

exports.updateDepartment = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid department ID." });
    }

    const department = await Department.findOne({
      _id: req.params.id,
      companyId: req.user.companyId,
    });

    if (!department) {
      return res.status(404).json({ success: false, message: "Department not found." });
    }

    if (req.body.name !== undefined) {
      if (!String(req.body.name).trim()) {
        return res.status(400).json({ success: false, message: "Name cannot be empty." });
      }
      department.name = String(req.body.name).trim();
    }

    if (req.body.description !== undefined) {
      department.description = req.body.description;
    }

    if (req.body.manager !== undefined) {
      if (req.body.manager === null || req.body.manager === "") {
        department.manager = null;
      } else {
        if (!isValidId(req.body.manager)) {
          return res.status(400).json({ success: false, message: "Invalid manager ID." });
        }
        const managerUser = await User.findOne({
          _id: req.body.manager,
          companyId: req.user.companyId,
          role: { $in: ["manager", "company_admin"] },
          status: "active",
        });
        if (!managerUser) {
          return res.status(400).json({ success: false, message: "Active manager not found." });
        }
        department.manager = managerUser._id;
      }
    }

    await department.save();

    const populated = await Department.findById(department._id).populate(
      "manager",
      "fullName email role"
    );

    return res.status(200).json({ success: true, message: "Department updated.", department: populated });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ success: false, message: "Department name already exists." });
    }
    console.error("Update Department Error:", error);
    return res.status(500).json({ success: false, message: "Failed to update department." });
  }
};

exports.deleteDepartment = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid department ID." });
    }

    const department = await Department.findOneAndDelete({
      _id: req.params.id,
      companyId: req.user.companyId,
    });

    if (!department) {
      return res.status(404).json({ success: false, message: "Department not found." });
    }

    // Clear department from users.
    await User.updateMany(
      { companyId: req.user.companyId, department: department._id },
      { $set: { department: null } }
    );

    return res.status(200).json({ success: true, message: "Department deleted." });
  } catch (error) {
    console.error("Delete Department Error:", error);
    return res.status(500).json({ success: false, message: "Failed to delete department." });
  }
};