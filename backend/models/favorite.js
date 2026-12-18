const mongoose = require("mongoose");

// A hackathon a user saved: the rubric's "saved data". It holds only the two ids; the event
// itself stays in the hackathons collection, so a change the admin makes there shows here too.
const favoriteSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: "user", required: true },
    hackathon: { type: mongoose.Schema.Types.ObjectId, ref: "hackathon", required: true },
  },
  {
    timestamps: true,
    // The owner is the logged-in user, who does not need it back.
    toJSON: {
      transform: (doc, ret) => ({ _id: ret._id, hackathon: ret.hackathon, createdAt: ret.createdAt }),
    },
  },
);

// Each user saves a hackathon once: a second save is refused by the database (409). The same
// index also makes "the favorites of this owner" a quick lookup.
favoriteSchema.index({ owner: 1, hackathon: 1 }, { unique: true });

module.exports = mongoose.model("favorite", favoriteSchema);
