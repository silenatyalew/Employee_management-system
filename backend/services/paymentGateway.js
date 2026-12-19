// Payment integration interface.
//
// The rest of the app only calls these functions. To connect a real provider
// (Stripe, Chapa, Paystack, ...), change this file only:
//   1. Set PAYMENT_PROVIDER in backend/.env.
//   2. Add a branch in createCheckout() that calls the provider and returns
//      its checkout URL.
//   3. Add a branch in verifyPayment() that asks the provider if the payment
//      is complete (or verify the webhook signature).
//
// For now the "manual" provider works like a test gateway. It creates a
// reference number and lets the admin confirm the payment in the Billing tab.

const PROVIDER = (process.env.PAYMENT_PROVIDER || "manual").toLowerCase();

function makeReference() {
  const time = Date.now().toString(36).toUpperCase();
  const random = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `PAY-${time}-${random}`;
}

// Start a payment for one invoice.
// Returns { provider, reference, checkoutUrl, status, message }.
function createCheckout({ invoice }) {
  if (PROVIDER === "manual") {
    return {
      provider: "manual",
      reference: makeReference(),
      checkoutUrl: null,
      status: "pending",
      message:
        "No online payment provider is connected yet. Press Confirm Payment to mark this invoice as paid.",
      invoiceId: invoice._id,
      amount: invoice.amount,
      currency: invoice.currency,
    };
  }

  // Add real providers here, for example:
  // if (PROVIDER === "stripe") { ... return { provider: "stripe", reference, checkoutUrl, status: "pending" }; }
  throw new Error(
    `Payment provider "${PROVIDER}" is not connected. Use PAYMENT_PROVIDER=manual.`
  );
}

// Check if a payment is complete.
// Returns { paid, reference }.
function verifyPayment(reference) {
  if (PROVIDER === "manual") {
    return { paid: Boolean(reference), reference };
  }

  // Real providers: call the provider API or check a webhook event here.
  throw new Error(
    `Payment provider "${PROVIDER}" is not connected. Use PAYMENT_PROVIDER=manual.`
  );
}

function getProviderName() {
  return PROVIDER;
}

module.exports = { createCheckout, verifyPayment, getProviderName };
