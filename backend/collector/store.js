// Database access for the collector. The pipeline only sees these five functions, so a dry run
// (and the tests) can swap the real database for a version that writes nothing.

const Hackathon = require("../models/hackathon");
const CollectionRun = require("../models/collectionRun");

// What duplicate detection and date suggestions need from each stored event.
const KNOWN_FIELDS = [
  "name", "link", "alternateLinks", "status", "rejectedBy", "suggestedChanges",
  "registrationStart", "registrationEnd", "eventStart", "eventEnd",
].join(" ");

function mongoStore() {
  return {
    // Every status, so a rejected event is recognized and not suggested again next week.
    findAllEvents: () => Hackathon.find({}, KNOWN_FIELDS).lean(),

    saveNew: async (doc) => (await Hackathon.create(doc)).toObject(),

    markSeen: (id, { links = [], suggestedChanges = [] }) => Hackathon.updateOne(
      { _id: id },
      {
        $set: { lastSeenAt: new Date() },
        $addToSet: { alternateLinks: { $each: links } },
        $push: { suggestedChanges: { $each: suggestedChanges } },
      },
      { runValidators: true },
    ),

    startRun: async (data) => (await CollectionRun.create(data)).toObject(),

    finishRun: (id, data) => CollectionRun.updateOne({ _id: id }, { $set: data }, { runValidators: true }),
  };
}

// Reads the real database but writes nothing. New documents are still validated by the model,
// so a dry run also shows the ones the database would refuse.
function dryRunStore(base = mongoStore()) {
  return {
    findAllEvents: () => base.findAllEvents(),
    saveNew: async (doc) => {
      await new Hackathon(doc).validate();
      return { ...doc, _id: null };
    },
    markSeen: async () => {},
    startRun: async (data) => ({ ...data, _id: null }),
    finishRun: async () => {},
  };
}

module.exports = { mongoStore, dryRunStore };
