const { rateLimit } = require("express-rate-limit");
const { RATE_LIMIT } = require("../utils/config");
const { MESSAGES } = require("../utils/constants");

// Caps the requests one IP address can make per time window; after that the API answers 429
// until the window ends. It keeps a script from trying passwords or flooding the database.
const limiter = rateLimit({
  windowMs: RATE_LIMIT.windowMs,
  limit: RATE_LIMIT.limit,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { message: MESSAGES.TOO_MANY_REQUESTS },
});

module.exports = limiter;
