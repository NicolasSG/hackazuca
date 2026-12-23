// validate() runs the schema validators without a database connection.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const Hackathon = require("../models/hackathon");
const CollectionRun = require("../models/collectionRun");

const validHackathon = () => ({
  name: "Hack The Path",
  link: "https://www.hackthepath.com.br/",
  eventStart: "2027-02-20",
  eventEnd: "2027-02-21",
  dedupeKey: "hackthepath.com.br|path|2027",
});

// Returns the paths that failed validation, or [] when the document is valid.
const errorPaths = async (doc) => {
  try {
    await doc.validate();
    return [];
  } catch (err) {
    return Object.keys(err.errors);
  }
};

test("a minimal hackathon is valid and starts as pending", async () => {
  const hackathon = new Hackathon(validHackathon());
  assert.deepEqual(await errorPaths(hackathon), []);
  assert.equal(hackathon.status, "pending");
  assert.equal(hackathon.registrationEnd, null);
  assert.equal(hackathon.format, null);
  assert.equal(hackathon.review, null);
  assert.deepEqual([...hackathon.topics], []);
  assert.equal(hackathon.summary, null);
  assert.equal(hackathon.prize, null);
});

test("topics come from the site's list, at most 3 and without repeats", async () => {
  const withTopics = (topics) => new Hackathon({ ...validHackathon(), topics });
  assert.deepEqual(await errorPaths(withTopics(["ai", "games", "health"])), []);
  assert.deepEqual(await errorPaths(withTopics(["ai", "space"])), ["topics.1"]);
  assert.deepEqual(await errorPaths(withTopics(["ai", "games", "health", "web3"])), ["topics"]);
  assert.deepEqual(await errorPaths(withTopics(["ai", "ai"])), ["topics"]);
});

test("name, link and dedupeKey are required", async () => {
  const hackathon = new Hackathon({});
  assert.deepEqual((await errorPaths(hackathon)).sort(), ["dedupeKey", "link", "name"]);
});

test("dates must be real YYYY-MM-DD days", async () => {
  const hackathon = new Hackathon({
    ...validHackathon(),
    registrationEnd: "10/01/2027",
    eventStart: "2027-02-30",
  });
  assert.deepEqual((await errorPaths(hackathon)).sort(), ["eventStart", "registrationEnd"]);
});

test("links must be public https, including alternate links", async () => {
  const hackathon = new Hackathon({
    ...validHackathon(),
    link: "http://www.hackthepath.com.br/",
    alternateLinks: ["https://127.0.0.1/"],
  });
  assert.deepEqual((await errorPaths(hackathon)).sort(), ["alternateLinks.0", "link"]);
});

test("enums reject unknown values", async () => {
  const hackathon = new Hackathon({
    ...validHackathon(),
    status: "published",
    format: "remote",
    rejectedBy: "ai",
  });
  assert.deepEqual((await errorPaths(hackathon)).sort(), ["format", "rejectedBy", "status"]);
});

test("a review needs a source and a recommendation from the allowed lists", async () => {
  const hackathon = new Hackathon({
    ...validHackathon(),
    review: { source: "page", recommendation: "maybe", evidence: [{ field: "eventStart", value: "2027-02-20" }] },
  });
  assert.deepEqual(await errorPaths(hackathon), ["review.recommendation"]);
  assert.equal(hackathon.review.evidence[0].confirmed, false);
});

test("a collection run starts as running with zeroed counts", async () => {
  const run = new CollectionRun({ searchModels: ["google/gemini-3.8-flash"] });
  assert.deepEqual(await errorPaths(run), []);
  assert.equal(run.status, "running");
  assert.equal(run.costUsd, 0);
  assert.equal(run.counts.new, 0);
  assert.equal(run.counts.saved, 0);
  assert.deepEqual(run.failures.toObject(), []);
});
