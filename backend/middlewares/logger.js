const path = require("node:path");
const winston = require("winston");
const expressWinston = require("express-winston");
const { isVercel } = require("../utils/config");

// One JSON line per request in backend/request.log and per error in backend/error.log (git
// ignores *.log). Headers and bodies stay out on purpose: they carry the JWT and passwords.
const LOG_DIR = path.join(__dirname, "..");
const REQUEST_FIELDS = ["method", "originalUrl"];

// Vercel's filesystem is read-only: creating the file there would crash the function. Its
// console output goes to the project's Logs tab instead.
const logFile = (fileName) => (isVercel
  ? new winston.transports.Console()
  : new winston.transports.File({ filename: path.join(LOG_DIR, fileName) }));
const jsonLines = winston.format.combine(winston.format.timestamp(), winston.format.json());

const requestLogger = expressWinston.logger({
  transports: [logFile("request.log")],
  format: jsonLines,
  requestWhitelist: REQUEST_FIELDS,
  responseWhitelist: ["statusCode"],
  msg: "{{req.method}} {{req.originalUrl}} {{res.statusCode}} {{res.responseTime}}ms",
});

// Runs before the central error handler, so every error is logged with its stack, including
// the ones the client only sees as a generic 500. The library's default details would label
// every error "uncaughtException" and add the process and OS state, so only these are kept.
const errorLogger = expressWinston.errorLogger({
  transports: [logFile("error.log")],
  format: jsonLines,
  requestWhitelist: REQUEST_FIELDS,
  msg: "{{req.method}} {{req.originalUrl}}: {{err.message}}",
  exceptionToMeta: (err) => ({
    name: err.name,
    statusCode: err.statusCode,
    code: err.code,
    stack: err.stack,
  }),
});

module.exports = { requestLogger, errorLogger };
