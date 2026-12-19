// Small in-memory rate limiter.
// It counts requests per IP address in a fixed time window.
// This is enough for one server process. For many servers, use a shared store.

function createRateLimiter({ windowMs, max, message }) {
  const hits = new Map();

  // Remove old entries from time to time so the Map does not grow forever.
  const cleanup = setInterval(() => {
    const now = Date.now();

    for (const [key, entry] of hits) {
      if (entry.resetAt <= now) {
        hits.delete(key);
      }
    }
  }, windowMs);

  // Do not keep the Node process alive because of this timer.
  if (typeof cleanup.unref === "function") {
    cleanup.unref();
  }

  return function rateLimiter(req, res, next) {
    const key = req.ip || req.socket.remoteAddress || "unknown";
    const now = Date.now();

    let entry = hits.get(key);

    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs };
      hits.set(key, entry);
    }

    entry.count += 1;

    if (entry.count > max) {
      const waitSeconds = Math.ceil((entry.resetAt - now) / 1000);
      res.set("Retry-After", String(waitSeconds));

      return res.status(429).json({
        success: false,
        message:
          message || "Too many requests. Please try again later.",
      });
    }

    return next();
  };
}

module.exports = { createRateLimiter };
