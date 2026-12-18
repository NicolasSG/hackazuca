const User = require("../models/user");
const { UnauthorizedError, ForbiddenError } = require("../errors");
const { MESSAGES } = require("../utils/constants");

// For the admin routes, after auth and requireDatabase. The role is read from the database on
// every request, not from the token: promoting or demoting someone works at once, without
// waiting for their token to expire.
async function requireAdmin(req, res, next) {
  try {
    const user = await User.findById(req.user._id).select("role");
    // A valid token whose user was deleted: there is no one logged in.
    if (!user) throw new UnauthorizedError();
    if (user.role !== "admin") throw new ForbiddenError(MESSAGES.ADMIN_ONLY);
  } catch (err) {
    next(err);
    return;
  }
  next();
}

module.exports = requireAdmin;
