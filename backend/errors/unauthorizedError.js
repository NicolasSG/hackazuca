const HttpError = require("./httpError");
const { STATUS, MESSAGES } = require("../utils/constants");

// 401: the request has no valid login (missing, wrong or expired token, wrong password).
class UnauthorizedError extends HttpError {
  constructor(message = MESSAGES.UNAUTHORIZED) {
    super(STATUS.UNAUTHORIZED, message);
  }
}

module.exports = UnauthorizedError;
