const mongoose = require("mongoose");
const { isIsoDate, isPublicHttpsUrl } = require("../collector/rules");
const { HACKATHON_TOPICS, MAX_HACKATHON_TOPICS } = require("../utils/constants");

// Dates are "YYYY-MM-DD" strings, not Date: a day without a time becomes UTC midnight
// and shows as the previous day in São Paulo. Strings in this format also sort correctly.
const dateField = {
  type: String,
  default: null,
  validate: {
    validator: (value) => value === null || isIsoDate(value),
    message: (props) => `${props.value} is not a YYYY-MM-DD date`,
  },
};

const linkValidator = {
  validator: isPublicHttpsUrl,
  message: (props) => `${props.value} is not a public https link`,
};

// One piece of evidence: a value the reviewer AI extracted and the literal quote that supports it.
// `confirmed` is set by code, after checking that the quote really exists in the source text.
const evidenceSchema = new mongoose.Schema(
  {
    field: { type: String, required: true },
    value: { type: String, default: null },
    quote: { type: String, default: null },
    confirmed: { type: Boolean, default: false },
  },
  { _id: false },
);

const reviewSchema = new mongoose.Schema(
  {
    // "page": the code downloaded the event page. "search_excerpt": only the search
    // snippets were available (domains in NO_DIRECT_FETCH). "none": nothing to read.
    source: { type: String, enum: ["page", "search_excerpt", "none"], required: true },
    model: { type: String, default: null },
    recommendation: { type: String, enum: ["approve", "reject", "unsure"], required: true },
    reason: { type: String, default: null }, // written in Portuguese, for the admin
    evidence: { type: [evidenceSchema], default: [] },
    reviewedAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

// A change found in a later collection (e.g. an extended deadline). It is only a suggestion:
// the stored value changes when the admin accepts it.
const suggestedChangeSchema = new mongoose.Schema(
  {
    field: { type: String, required: true },
    currentValue: { type: String, default: null },
    suggestedValue: { type: String, default: null },
    quote: { type: String, default: null },
    foundAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

const hackathonSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 200 },
    link: { type: String, required: true, trim: true, validate: linkValidator },
    alternateLinks: { type: [{ type: String, validate: linkValidator }], default: [] },
    organizer: { type: String, default: null, trim: true },
    format: { type: String, enum: ["online", "in_person", "hybrid", null], default: null },
    city: { type: String, default: null, trim: true },
    state: { type: String, default: null, trim: true },
    eligibility: { type: String, default: null, trim: true }, // e.g. "students aged 13 to 18"
    // What the event is about, main topic first. The collector saves only topics whose quote it
    // found in the source (they are in review.evidence).
    topics: {
      type: [{ type: String, enum: HACKATHON_TOPICS }],
      default: [],
      validate: {
        validator: (list) => list.length <= MAX_HACKATHON_TOPICS && new Set(list).size === list.length,
        message: `at most ${MAX_HACKATHON_TOPICS} different topics`,
      },
    },
    // Written by the reviewer AI, in Portuguese, not quoted from the source: the admin reads it
    // before approving and can fix it.
    summary: { type: String, default: null, trim: true },
    prize: { type: String, default: null, trim: true }, // in Portuguese, e.g. "US$ 50.000 em prêmios"

    registrationStart: dateField,
    registrationEnd: dateField,
    eventStart: dateField,
    eventEnd: dateField,

    // The collector only writes "pending" or rule-based "rejected". Only the admin approves.
    status: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending",
      required: true,
    },
    rejectedBy: { type: String, enum: ["rule", "admin", null], default: null },
    rejectionReason: { type: String, default: null },
    review: { type: reviewSchema, default: null },
    possibleDuplicateOf: { type: mongoose.Schema.Types.ObjectId, ref: "hackathon", default: null },
    suggestedChanges: { type: [suggestedChangeSchema], default: [] },

    // Normalized link + name + year (built in collector/duplicates.js). The unique index is
    // the last guard against saving the same event twice, even if the code has a bug.
    dedupeKey: { type: String, required: true, unique: true },
    foundByModel: { type: String, default: null },
    foundInRun: { type: mongoose.Schema.Types.ObjectId, ref: "collectionRun", default: null },
    lastSeenAt: { type: Date, default: Date.now },
  },
  // createdAt doubles as "first seen"; updatedAt tracks the last change of any kind.
  { timestamps: true },
);

module.exports = mongoose.model("hackathon", hackathonSchema);
