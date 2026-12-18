const HttpError = require("./httpError");
const { STATUS, MESSAGES } = require("../utils/constants");

// 403: the user is logged in but may not do this (another user's favorite, an admin route).
class ForbiddenError extends HttpError {
  constructor(message = MESSAGES.FORBIDDEN) {
    super(STATUS.FORBIDDEN, message);
  }
}

module.exports = ForbiddenError;
