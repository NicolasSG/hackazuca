const HttpError = require("./httpError");
const { STATUS, MESSAGES } = require("../utils/constants");

class BadRequestError extends HttpError {
  constructor(message = MESSAGES.BAD_REQUEST) {
    super(STATUS.BAD_REQUEST, message);
  }
}

module.exports = BadRequestError;
