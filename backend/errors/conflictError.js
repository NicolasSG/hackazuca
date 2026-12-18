const HttpError = require("./httpError");
const { STATUS, MESSAGES } = require("../utils/constants");

// 409: the record already exists (an email already registered, a hackathon already saved).
class ConflictError extends HttpError {
  constructor(message = MESSAGES.CONFLICT) {
    super(STATUS.CONFLICT, message);
  }
}

module.exports = ConflictError;
