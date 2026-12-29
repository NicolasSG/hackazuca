// A request that does not match its schema (middlewares/validation.js). It says which part of
// the request failed (`segment`: "headers", "params", "query" or "body") and carries Joi's
// details. The central error handler turns it into a 401 (a bad Authorization header) or a 400
// that names the wrong fields. It has no status of its own, so it does not extend HttpError.
class RequestValidationError extends Error {
  constructor(segment, joiError) {
    super(joiError.message);
    this.name = "RequestValidationError";
    this.segment = segment;
    this.details = joiError.details;
  }
}

module.exports = RequestValidationError;
