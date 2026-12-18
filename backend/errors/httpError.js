// Base class for the errors the API raises on purpose. The central error handler sends their
// status and message to the client; any other error becomes a generic 500.
class HttpError extends Error {
  constructor(statusCode, message) {
    super(message);
    this.name = this.constructor.name;
    this.statusCode = statusCode;
  }
}

module.exports = HttpError;
