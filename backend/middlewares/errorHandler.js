const mongoose = require("mongoose");
const { isCelebrateError, Segments } = require("celebrate");
const { HttpError } = require("../errors");
const { STATUS, MESSAGES } = require("../utils/constants");

// A request that failed validation (middlewares/validation.js). A missing or malformed
// Authorization header means "not logged in" (401); anything else is bad data (400), and the
// message names the wrong fields, e.g. "Dados inválidos: email, password".
function describeValidationError(err) {
  if (err.details.has(Segments.HEADERS)) {
    return { status: STATUS.UNAUTHORIZED, message: MESSAGES.UNAUTHORIZED };
  }
  // A rule about the whole object (an empty update, for example) has no field to name.
  const fields = [...err.details.values()]
    .flatMap((joiError) => joiError.details.map((detail) => detail.path.join(".")))
    .filter(Boolean);
  const message = fields.length > 0
    ? `${MESSAGES.BAD_REQUEST}: ${[...new Set(fields)].join(", ")}`
    : MESSAGES.BAD_REQUEST;
  return { status: STATUS.BAD_REQUEST, message };
}

// Decides what the client sees for an error. Errors the API raised on purpose (HttpError) keep
// their status and message. Known library errors get a fitting status and our own message.
// Anything else is a 500 with a generic message, so database and Node.js details never reach
// the client; the full error is already in error.log.
function describeError(err) {
  if (err instanceof HttpError) {
    return { status: err.statusCode, message: err.message };
  }
  if (isCelebrateError(err)) {
    return describeValidationError(err);
  }
  // Thrown by express.json() for a body that is not valid JSON or is too large.
  if (err.type === "entity.parse.failed") {
    return { status: STATUS.BAD_REQUEST, message: MESSAGES.INVALID_JSON };
  }
  if (err.type === "entity.too.large") {
    return { status: STATUS.PAYLOAD_TOO_LARGE, message: MESSAGES.PAYLOAD_TOO_LARGE };
  }
  // An id that is not a valid ObjectId, e.g. /favorites/abc.
  if (err instanceof mongoose.Error.CastError) {
    return { status: STATUS.BAD_REQUEST, message: MESSAGES.INVALID_ID };
  }
  if (err instanceof mongoose.Error.ValidationError) {
    return { status: STATUS.BAD_REQUEST, message: MESSAGES.BAD_REQUEST };
  }
  // A unique index refused a second copy of a record.
  if (err.code === 11000) {
    return { status: STATUS.CONFLICT, message: MESSAGES.CONFLICT };
  }
  return { status: STATUS.SERVER_ERROR, message: MESSAGES.SERVER_ERROR };
}

// Express knows this is the error handler because it takes four arguments.
function errorHandler(err, req, res, next) {
  // If the response has already started, only Express's own handler can close it.
  if (res.headersSent) {
    next(err);
    return;
  }
  const { status, message } = describeError(err);
  res.status(status).send({ message });
}

module.exports = errorHandler;
