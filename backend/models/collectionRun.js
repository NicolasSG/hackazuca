const mongoose = require("mongoose");

// One record per `npm run collect`, so cost and results can be compared over time.
const countsSchema = new mongoose.Schema(
  {
    found: { type: Number, default: 0 }, // items returned by the search models
    invalid: { type: Number, default: 0 }, // dropped by format validation
    new: { type: Number, default: 0 },
    duplicates: { type: Number, default: 0 },
    unsure: { type: Number, default: 0 }, // possible duplicates sent to the reviewer AI
    verified: { type: Number, default: 0 }, // items the reviewer AI read
    rejectedByRule: { type: Number, default: 0 }, // e.g. registration already closed
    saved: { type: Number, default: 0 },
  },
  { _id: false },
);

// "errors" is a reserved path name in Mongoose, hence "failures".
const failureSchema = new mongoose.Schema(
  {
    step: { type: String, required: true },
    message: { type: String, required: true },
    link: { type: String, default: null },
  },
  { _id: false },
);

const collectionRunSchema = new mongoose.Schema({
  startedAt: { type: Date, default: Date.now },
  finishedAt: { type: Date, default: null },
  status: {
    type: String,
    enum: ["running", "finished", "stopped_cost_limit", "failed"],
    default: "running",
  },
  dryRun: { type: Boolean, default: false },
  searchModels: { type: [String], default: [] },
  // Log file of the earlier search this run reused (--from-search); null when it searched itself.
  reusedSearch: { type: String, default: null },
  verifyModel: { type: String, default: null },
  costUsd: { type: Number, default: 0 },
  counts: { type: countsSchema, default: () => ({}) },
  failures: { type: [failureSchema], default: [] },
});

module.exports = mongoose.model("collectionRun", collectionRunSchema);
