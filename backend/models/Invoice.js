const mongoose = require("mongoose");

// One invoice record for one billing period or one plan change.
const invoiceSchema = new mongoose.Schema(
  {
    companyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Company",
      required: true,
      index: true,
    },

    subscriptionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Subscription",
      default: null,
    },

    invoiceNumber: {
      type: String,
      required: true,
      trim: true,
    },

    planName: {
      type: String,
      default: "",
      trim: true,
    },

    billing: {
      type: String,
      enum: ["monthly", "yearly"],
      default: "monthly",
    },

    amount: {
      type: Number,
      default: 0,
      min: 0,
    },

    currency: {
      type: String,
      default: "USD",
    },

    description: {
      type: String,
      default: "",
      trim: true,
    },

    status: {
      type: String,
      enum: ["paid", "pending", "failed", "refunded", "cancelled"],
      default: "pending",
    },

    periodStart: {
      type: Date,
      default: null,
    },

    periodEnd: {
      type: Date,
      default: null,
    },

    issuedAt: {
      type: Date,
      default: Date.now,
    },

    dueDate: {
      type: Date,
      default: null,
    },

    paidAt: {
      type: Date,
      default: null,
    },

    // Payment provider details. Filled by the payment interface.
    paymentProvider: {
      type: String,
      default: "",
    },

    paymentReference: {
      type: String,
      default: "",
    },
  },
  { timestamps: true }
);

// Invoice numbers are unique inside one company.
invoiceSchema.index({ companyId: 1, invoiceNumber: 1 }, { unique: true });
invoiceSchema.index({ companyId: 1, issuedAt: -1 });

module.exports = mongoose.model("Invoice", invoiceSchema);
