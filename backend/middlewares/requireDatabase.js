const { connectDatabase } = require("../utils/database");

// Put before the routes that use the database (from step 3 on). Once connected it only waits
// for an already settled promise. A failed connection goes to the central error handler, which
// answers a generic 500, and error.log keeps the real reason.
async function requireDatabase(req, res, next) {
  try {
    await connectDatabase();
  } catch (err) {
    next(err);
    return;
  }
  next();
}

module.exports = requireDatabase;
