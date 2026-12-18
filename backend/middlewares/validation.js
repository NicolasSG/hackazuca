const { celebrate, Joi, Segments } = require("celebrate");

// Request schemas, checked before the controller runs. A request that does not match never
// reaches it: the central error handler answers 400 with the wrong fields (401 for headers).
// Unknown fields are rejected too, so nobody can send `role: "admin"` in a signup.

// abortEarly: false reports every wrong field at once, not only the first one.
const validate = (rules) => celebrate(rules, { abortEarly: false });

const email = Joi.string().trim().lowercase().email()
  .max(254)
  .required();

// A MongoDB ObjectId: 24 hexadecimal characters.
const objectId = Joi.string().hex().length(24);

const validateSignup = validate({
  [Segments.BODY]: Joi.object({
    email,
    // bcrypt only uses the first 72 bytes of a password.
    password: Joi.string().min(8).max(72).required(),
    name: Joi.string().trim().min(2).max(30)
      .required(),
  }),
});

// No minimum length here: signin only checks the password against the stored hash.
const validateSignin = validate({
  [Segments.BODY]: Joi.object({
    email,
    password: Joi.string().max(72).required(),
  }),
});

// "Authorization: Bearer <JWT>", where a JWT is three base64url parts joined by dots. Other
// headers are allowed: browsers send many.
const validateAuthHeader = validate({
  [Segments.HEADERS]: Joi.object({
    authorization: Joi.string().pattern(/^Bearer [\w-]+\.[\w-]+\.[\w-]+$/).required(),
  }).unknown(true),
});

// Only the hackathon: the owner always comes from the token, never from the body.
const validateFavorite = validate({
  [Segments.BODY]: Joi.object({ hackathonId: objectId.required() }),
});

const validateFavoriteId = validate({
  [Segments.PARAMS]: Joi.object({ favoriteId: objectId.required() }),
});

module.exports = {
  validateSignup, validateSignin, validateAuthHeader, validateFavorite, validateFavoriteId,
};
