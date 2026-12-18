const HttpError = require("./httpError");
const { STATUS, MESSAGES } = require("../utils/constants");

class NotFoundError extends HttpError {
  constructor(message = MESSAGES.NOT_FOUND) {
    super(STATUS.NOT_FOUND, message);
  }
}

module.exports = NotFoundError;
