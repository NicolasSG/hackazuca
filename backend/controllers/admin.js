const Hackathon = require("../models/hackathon");
const { NotFoundError } = require("../errors");
const { MESSAGES } = require("../utils/constants");

// GET /api/admin/hackathons?status=pending (the default). Everything the admin needs to decide:
// the AI review with its quotes, the suggested changes and the possible duplicate. Newest first.
async function listForReview(req, res, next) {
  try {
    const hackathons = await Hackathon.find({ status: req.query.status })
      .sort({ createdAt: -1, _id: -1 })
      .populate({ path: "possibleDuplicateOf", select: "name link status" })
      .select("-__v");
    res.send(hackathons);
  } catch (err) {
    next(err);
  }
}

// PATCH /api/admin/hackathons/:hackathonId. Approves or rejects, and can fix public fields in
// the same request (a wrong name or date the collector saved). runValidators applies the
// model's rules to the update too, on top of the request validation.
async function reviewHackathon(req, res, next) {
  try {
    const { status, rejectionReason, ...fields } = req.body;
    const update = { ...fields };
    if (status === "approved") {
      Object.assign(update, { status, rejectedBy: null, rejectionReason: null });
    }
    if (status === "rejected") {
      Object.assign(update, { status, rejectedBy: "admin", rejectionReason: rejectionReason ?? null });
    }

    const hackathon = await Hackathon.findByIdAndUpdate(req.params.hackathonId, update, {
      returnDocument: "after",
      runValidators: true,
    })
      .select("-__v")
      .orFail(new NotFoundError(MESSAGES.HACKATHON_NOT_FOUND));
    res.send(hackathon);
  } catch (err) {
    next(err);
  }
}

module.exports = { listForReview, reviewHackathon };
