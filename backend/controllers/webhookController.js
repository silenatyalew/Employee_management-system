const crypto = require("crypto");
const Invoice = require("../models/Invoice");

// Verify a webhook signature using HMAC-SHA256.
// The provider must send the signature in the X-Webhook-Signature header.
exports.handlePaymentWebhook = async (req, res) => {
  try {
    const secret = process.env.WEBHOOK_SECRET || process.env.PAYMENT_WEBHOOK_SECRET;

    if (!secret) {
      return res.status(503).json({
        success: false,
        message: "Webhook secret is not configured.",
      });
    }

    const signature = req.headers["x-webhook-signature"] || req.headers["x-signature"];
    const rawBody = JSON.stringify(req.body || {});

    const expected = crypto
      .createHmac("sha256", secret)
      .update(rawBody)
      .digest("hex");

    if (!signature || signature !== expected) {
      return res.status(401).json({ success: false, message: "Invalid webhook signature." });
    }

    const { invoiceNumber, status, transactionReference } = req.body || {};

    if (!invoiceNumber) {
      return res.status(400).json({ success: false, message: "invoiceNumber is required." });
    }

    const invoice = await Invoice.findOne({ invoiceNumber });

    if (!invoice) {
      return res.status(404).json({ success: false, message: "Invoice not found." });
    }

    if (status === "paid" || status === "success") {
      invoice.status = "paid";
      if (transactionReference) {
        invoice.transactionReference = transactionReference;
      }
      invoice.paidAt = new Date();
      await invoice.save();
    } else if (status === "failed") {
      invoice.status = "failed";
      await invoice.save();
    }

    return res.status(200).json({ success: true, message: "Webhook processed." });
  } catch (error) {
    console.error("Webhook Error:", error);
    return res.status(500).json({ success: false, message: "Webhook processing failed." });
  }
};