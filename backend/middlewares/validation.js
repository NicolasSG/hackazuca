const Joi = require("joi");
const { isIsoDate, isPublicHttpsUrl } = require("../collector/rules");
const { RequestValidationError } = require("../errors");
const { HACKATHON_TOPICS, MAX_HACKATHON_TOPICS } = require("../utils/constants");

// Request schemas, checked before the controller runs. A request that does not match never
// reaches it: the central error handler answers 400 with the wrong fields (401 for headers).
// Unknown fields are rejected too, so nobody can send `role: "admin"` in a signup.
// Every body schema is `.required()`: when a request has no JSON body (none at all, or another
// Content-Type such as text/plain), Express 5 leaves req.body undefined, and an optional schema
// would let it through to the controller.

// The parts of a request a schema can check, in the order they are checked. The first part that
// fails stops the request.
const SEGMENTS = ["headers", "params", "query", "body"];

// The middleware for one route: `rules` maps a part of the request to its Joi schema. Joi is
// called directly, not through celebrate: celebrate 16 is an ES module, and Vercel's function
// loader cannot require() one (the first deploy failed on it). abortEarly: false reports every
// wrong field at once, not only the first one. The checked value (trimmed, lowercased, with its
// defaults) replaces the original, with Object.defineProperty because in Express 5 req.query is
// a getter that cannot be assigned. Headers are only checked: the schema changes nothing in them.
const validate = (rules) => (req, res, next) => {
  for (const segment of SEGMENTS) {
    if (rules[segment]) {
      const { error, value } = rules[segment].validate(req[segment], { abortEarly: false });
      if (error) {
        next(new RequestValidationError(segment, error));
        return;
      }
      if (segment !== "headers") {
        Object.defineProperty(req, segment, {
          value, writable: true, enumerable: true, configurable: true,
        });
      }
    }
  }
  next();
};

const email = Joi.string().trim().lowercase().email()
  .max(254)
  .required();

// A MongoDB ObjectId: 24 hexadecimal characters.
const objectId = Joi.string().hex().length(24);

const validateSignup = validate({
  body: Joi.object({
    email,
    // bcrypt only uses the first 72 bytes of a password.
    password: Joi.string().min(8).max(72).required(),
    name: Joi.string().trim().min(2).max(30)
      .required(),
  }).required(),
});

// No minimum length here: signin only checks the password against the stored hash.
const validateSignin = validate({
  body: Joi.object({
    email,
    password: Joi.string().max(72).required(),
  }).required(),
});

// "Authorization: Bearer <JWT>", where a JWT is three base64url parts joined by dots. Other
// headers are allowed: browsers send many.
const validateAuthHeader = validate({
  headers: Joi.object({
    authorization: Joi.string().pattern(/^Bearer [\w-]+\.[\w-]+\.[\w-]+$/).required(),
  }).unknown(true),
});

// Only the hackathon: the owner always comes from the token, never from the body.
const validateFavorite = validate({
  body: Joi.object({ hackathonId: objectId.required() }).required(),
});

const validateFavoriteId = validate({
  params: Joi.object({ favoriteId: objectId.required() }),
});

// --- Admin review of hackathons ---

// The collector's own rules (collector/rules.js), so the admin cannot save a value the collector
// would refuse: a real calendar day in YYYY-MM-DD, and a public https link.
const satisfies = (check) => (value, helpers) => (check(value) ? value : helpers.error("any.invalid"));
const isoDate = Joi.string().custom(satisfies(isIsoDate)).allow(null);
const publicLink = Joi.string().trim().custom(satisfies(isPublicHttpsUrl));
// null clears a field the collector filled with a wrong value.
const optionalText = (maxLength) => Joi.string().trim().max(maxLength).allow(null);

const validateAdminList = validate({
  query: Joi.object({
    status: Joi.string().valid("pending", "approved", "rejected").default("pending"),
  }),
});

// A decision (approve or reject), corrections of the public fields, or both. Everything else
// (the AI review, the duplicate key, the dates the collector saw the event) stays as it is.
const validateHackathonReview = validate({
  params: Joi.object({ hackathonId: objectId.required() }),
  body: Joi.object({
    status: Joi.string().valid("approved", "rejected"),
    rejectionReason: Joi.string().trim().max(500)
      .when("status", { is: "rejected", otherwise: Joi.forbidden() }),
    name: Joi.string().trim().min(2).max(200),
    link: publicLink,
    organizer: optionalText(200),
    format: Joi.string().valid("online", "in_person", "hybrid").allow(null),
    city: optionalText(100),
    state: optionalText(100),
    eligibility: optionalText(300),
    // The whole list at once; [] clears it.
    topics: Joi.array().items(Joi.string().valid(...HACKATHON_TOPICS))
      .max(MAX_HACKATHON_TOPICS)
      .unique(),
    summary: optionalText(500),
    prize: optionalText(200),
    registrationStart: isoDate,
    registrationEnd: isoDate,
    eventStart: isoDate,
    eventEnd: isoDate,
  }).min(1).required(),
});

module.exports = {
  validateSignup,
  validateSignin,
  validateAuthHeader,
  validateFavorite,
  validateFavoriteId,
  validateAdminList,
  validateHackathonReview,
};
