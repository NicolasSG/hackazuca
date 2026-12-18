const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/user");
const { ConflictError, NotFoundError } = require("../errors");
const { JWT_SECRET, JWT_EXPIRES_IN, PASSWORD_SALT_ROUNDS } = require("../utils/config");
const { STATUS, MESSAGES } = require("../utils/constants");

// POST /api/signup. The body was validated by validateSignup. Answers 201 with the new user,
// whose toJSON leaves the password hash out.
async function createUser(req, res, next) {
  try {
    const { email, password, name } = req.body;
    const hash = await bcrypt.hash(password, PASSWORD_SALT_ROUNDS);
    const user = await User.create({ email, password: hash, name });
    res.status(STATUS.CREATED).send(user);
  } catch (err) {
    // The unique index on email refused a second account with the same address.
    next(err.code === 11000 ? new ConflictError(MESSAGES.EMAIL_TAKEN) : err);
  }
}

// POST /api/signin. Answers { token } for the right email and password, 401 otherwise.
async function login(req, res, next) {
  try {
    const { email, password } = req.body;
    const user = await User.findUserByCredentials(email, password);
    const token = jwt.sign({ _id: user._id.toString() }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
    res.send({ token });
  } catch (err) {
    next(err);
  }
}

// GET /api/users/me. The token is valid, but its user may have been deleted since.
async function getCurrentUser(req, res, next) {
  try {
    const user = await User.findById(req.user._id).orFail(new NotFoundError(MESSAGES.USER_NOT_FOUND));
    res.send(user);
  } catch (err) {
    next(err);
  }
}

module.exports = { createUser, login, getCurrentUser };
