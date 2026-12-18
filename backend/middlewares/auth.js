const jwt = require("jsonwebtoken");
const { JWT_SECRET } = require("../utils/config");
const { UnauthorizedError } = require("../errors");
const { MESSAGES } = require("../utils/constants");

// Lets the request through only with a valid token, and puts its payload ({ _id }) in req.user
// for the controllers. validateAuthHeader runs first and has already checked the header format.
// The algorithm is fixed, so a token cannot choose a weaker one (or "none") for itself.
function auth(req, res, next) {
  const token = req.headers.authorization.replace("Bearer ", "");
  try {
    req.user = jwt.verify(token, JWT_SECRET, { algorithms: ["HS256"] });
  } catch (err) {
    const message = err.name === "TokenExpiredError" ? MESSAGES.SESSION_EXPIRED : MESSAGES.UNAUTHORIZED;
    next(new UnauthorizedError(message));
    return;
  }
  next();
}

module.exports = auth;
