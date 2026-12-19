require("dotenv").config({ override: true });

const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const connectDB = require("../config/db");
const Company = require("../models/Company");
const User = require("../models/User");

async function run() {
  await connectDB();

  const email = "superadmin@ethiocoder.com";
  const existing = await User.findOne({ email });

  if (existing) {
    console.log("Super admin already exists:", email);
    await mongoose.disconnect();
    return;
  }

  const company = await Company.create({ companyName: "Ethio Coder Platform" });

  const hashed = await bcrypt.hash("Admin@1234", 12);

  await User.create({
    companyId: company._id,
    fullName: "Super Admin",
    email,
    password: hashed,
    role: "super_admin",
    status: "active",
  });

  console.log("Created super admin:", email, "password: Admin@1234");
  await mongoose.disconnect();
}

run().catch(async (error) => {
  console.error("Failed:", error);
  await mongoose.disconnect();
  process.exit(1);
});