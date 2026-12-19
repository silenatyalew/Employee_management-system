
require("dotenv").config({ override: true });

const express = require("express");
const cors = require("cors");

const connectDB = require("./config/db");

const authRoutes = require("./routes/authRoutes");
const protectedRoutes = require("./routes/protectedRoutes");
const notificationRoutes = require("./routes/notificationRoutes");
const projectRoutes = require("./routes/projectRoutes");
const taskRoutes = require("./routes/taskRoutes");
const employeeRoutes = require("./routes/employeeRoutes");
const dashboardRoutes = require("./routes/dashboardRoutes");
const planRoutes = require("./routes/planRoutes");
const subscriptionRoutes = require("./routes/subscriptionRoutes");
const companyRoutes = require("./routes/companyRoutes");
const settingsRoutes = require("./routes/settingsRoutes");
const commentRoutes = require("./routes/commentRoutes");
const departmentRoutes = require("./routes/departmentRoutes");
const activityLogRoutes = require("./routes/activityLogRoutes");
const superAdminRoutes = require("./routes/superAdminRoutes");
const webhookRoutes = require("./routes/webhookRoutes");

const app = express();

// Middleware
// The dev server can open as localhost or 127.0.0.1. Allow both.
const allowedOrigins = [
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  "http://localhost:5174",
  "http://127.0.0.1:5174",
  "http://localhost:5175",
  "http://127.0.0.1:5175",
];

if (process.env.CLIENT_URL) {
  allowedOrigins.push(process.env.CLIENT_URL.replace(/\/$/, ""));
}

app.use(
  cors({
    origin(origin, callback) {
      // Requests with no origin come from curl, Postman or the same server.
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      return callback(new Error("Not allowed by CORS"));
    },
  })
);

// The limit lets the admin send a small company logo as a data URL image.
app.use(express.json({ limit: "3mb" }));

// Test API
app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "Employee SaaS API is running.",
  });
});

// API Routes
app.use("/api/auth", authRoutes);
app.use("/api", protectedRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/projects", projectRoutes);
app.use("/api/tasks", taskRoutes);
app.use("/api/employees", employeeRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/plans", planRoutes);
app.use("/api/subscriptions", subscriptionRoutes);
app.use("/api/company", companyRoutes);
app.use("/api/settings", settingsRoutes);
app.use("/api/comments", commentRoutes);
app.use("/api/departments", departmentRoutes);
app.use("/api/activity-logs", activityLogRoutes);
app.use("/api/super-admin", superAdminRoutes);
app.use("/api/webhooks", webhookRoutes);

// Server
const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    await connectDB();

    app.listen(PORT, () => {
      console.log(`Server running on http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error("Server startup failed:", error.message);
    process.exit(1);
  }
};

startServer();
