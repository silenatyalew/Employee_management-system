const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authmiddleware");
const roleMiddleware = require("../middleware/roleMiddleware");

const {
  getOverview,
  subscribe,
  changePlan,
  cancelSubscription,
  getInvoices,
  getInvoiceById,
  payInvoice,
  confirmPayment,
} = require("../controllers/subscriptionController");

// Every subscription route needs a login. The records are scoped to the
// company in the token.
router.use(authMiddleware);

// Any logged-in role may read the overview (used by the dashboard).
router.get("/overview", getOverview);

// Any logged-in role may view the invoices of the company.
router.get("/invoices", getInvoices);

// Only the company admin can manage the subscription and billing.
router.use(roleMiddleware("company_admin"));

router.post("/subscribe", subscribe);
router.patch("/plan", changePlan);
router.post("/cancel", cancelSubscription);

router.get("/invoices/:id", getInvoiceById);
router.post("/invoices/:id/pay", payInvoice);
router.post("/invoices/:id/confirm", confirmPayment);

module.exports = router;
