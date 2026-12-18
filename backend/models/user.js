const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const validator = require("validator");
const { UnauthorizedError } = require("../errors");
const { MESSAGES } = require("../utils/constants");

const userSchema = new mongoose.Schema(
  {
    // Saved in lowercase, so "Ana@x.com" and "ana@x.com" are the same account. Mongoose applies
    // lowercase and trim to queries too, so signin finds the user whatever the case.
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      validate: {
        validator: (value) => validator.isEmail(value),
        message: (props) => `${props.value} is not a valid email`,
      },
    },
    // A bcrypt hash, never the password itself. `select: false` leaves it out of every query
    // unless one asks for it with .select("+password"), which only signin does.
    password: { type: String, required: true, select: false },
    name: {
      type: String, required: true, trim: true, minlength: 2, maxlength: 30,
    },
    // Only "admin" can review the collected hackathons. Nobody becomes admin through the API:
    // the signup schema rejects this field, and the role is changed in the database.
    role: { type: String, enum: ["user", "admin"], default: "user" },
  },
  {
    timestamps: true,
    // What the API sends for a user (res.send calls toJSON): a fixed list of fields, so the
    // password hash, or any field added later, never reaches the client by accident.
    toJSON: {
      transform: (doc, ret) => ({
        _id: ret._id, email: ret.email, name: ret.name, role: ret.role,
      }),
    },
  },
);

// One message for an unknown email and for a wrong password, so a failed signin does not tell
// which emails have accounts.
userSchema.statics.findUserByCredentials = async function findUserByCredentials(email, password) {
  const user = await this.findOne({ email }).select("+password");
  const matches = user ? await bcrypt.compare(password, user.password) : false;
  if (!matches) throw new UnauthorizedError(MESSAGES.WRONG_CREDENTIALS);
  return user;
};

module.exports = mongoose.model("User", userSchema);
