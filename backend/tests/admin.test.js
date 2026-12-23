// Its own throwaway database, set before anything loads the config (see helpers/testDatabase.js).
process.env.DB_URL = "mongodb://127.0.0.1:27017/hackathons-test-admin";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const jwt = require("jsonwebtoken");
const { testWithDatabase } = require("./helpers/testDatabase");
const { startApi } = require("./helpers/api");
const app = require("../app");
const User = require("../models/user");
const Hackathon = require("../models/hackathon");
const { makeAdmin } = require("../scripts/makeAdmin");
const { JWT_SECRET } = require("../utils/config");
const { MESSAGES } = require("../utils/constants");

const MODELS = [User, Hackathon];
const SOME_ID = "65a1b2c3d4e5f60718293a4b";

const request = startApi(app);
const tokenFor = (user) => jwt.sign({ _id: user._id.toString() }, JWT_SECRET);

// One admin and one regular user, created once. Each test creates its own hackathons.
let users = null;

async function setup() {
  if (!users) {
    const [admin, regular] = await User.create([
      { email: "admin@example.com", password: "not-a-real-hash", name: "Admin", role: "admin" },
      { email: "user@example.com", password: "not-a-real-hash", name: "User" },
    ]);
    users = { admin: tokenFor(admin), regular: tokenFor(regular) };
  }
  await Hackathon.deleteMany({});
  return users;
}

let counter = 0;
function createHackathon(fields = {}) {
  counter += 1;
  return Hackathon.create({
    name: `Hack ${counter}`,
    link: `https://example.com/hack-${counter}`,
    dedupeKey: `hack-${counter}`,
    review: {
      source: "page",
      recommendation: "approve",
      reason: "Hackathon presencial com inscrições abertas.",
      evidence: [{
        field: "eventStart", value: "2027-03-01", quote: "1º de março de 2027", confirmed: true,
      }],
    },
    ...fields,
  });
}

const review = (token, id, body) => request("PATCH", `/admin/hackathons/${id}`, { token, body });

// --- Who may use the admin routes ---

test("the admin routes need a login", async () => {
  assert.equal((await request("GET", "/admin/hackathons")).status, 401);
  assert.equal((await request("PATCH", `/admin/hackathons/${SOME_ID}`, { body: { status: "approved" } })).status, 401);
});

testWithDatabase("a user who is not an admin gets a 403", MODELS, async () => {
  const { regular } = await setup();
  const hackathon = await createHackathon();
  for (const result of [
    await request("GET", "/admin/hackathons", { token: regular }),
    await review(regular, hackathon._id, { status: "approved" }),
  ]) {
    assert.equal(result.status, 403);
    assert.deepEqual(result.body, { message: MESSAGES.ADMIN_ONLY });
  }
  assert.equal((await Hackathon.findById(hackathon._id)).status, "pending");
});

testWithDatabase("a valid token whose user was deleted gets a 401", MODELS, async () => {
  await setup();
  const ghost = jwt.sign({ _id: SOME_ID }, JWT_SECRET);
  const { status } = await request("GET", "/admin/hackathons", { token: ghost });
  assert.equal(status, 401);
});

testWithDatabase("the role is read from the database: a promotion works with the same token", MODELS, async () => {
  await setup();
  const later = await User.create({ email: "Later@Example.com", password: "not-a-real-hash", name: "Later" });
  const token = tokenFor(later);
  assert.equal((await request("GET", "/admin/hackathons", { token })).status, 403);

  const promoted = await makeAdmin("  LATER@example.com ");
  assert.equal(promoted.role, "admin");
  assert.equal((await request("GET", "/admin/hackathons", { token })).status, 200);
});

testWithDatabase("make-admin refuses an email nobody signed up with", MODELS, async () => {
  await setup();
  await assert.rejects(makeAdmin("nobody@example.com"), /No user has the email nobody@example.com/);
});

// --- Listing for review ---

testWithDatabase("the admin lists the pending events, newest first, with the AI review", MODELS, async () => {
  const { admin } = await setup();
  const approved = await createHackathon({ status: "approved" });
  const older = await createHackathon();
  const newer = await createHackathon({ possibleDuplicateOf: approved._id });
  await createHackathon({ status: "rejected", rejectedBy: "rule" });

  const { status, body } = await request("GET", "/admin/hackathons", { token: admin });
  assert.equal(status, 200);
  assert.deepEqual(body.map((hackathon) => hackathon._id), [newer.id, older.id]);
  assert.equal(body[0].review.recommendation, "approve");
  assert.equal(body[0].review.evidence[0].quote, "1º de março de 2027");
  assert.deepEqual(body[0].possibleDuplicateOf, {
    _id: approved.id, name: approved.name, link: approved.link, status: "approved",
  });
});

testWithDatabase("the list can show approved or rejected events instead, and refuses other statuses", MODELS, async () => {
  const { admin } = await setup();
  const rejected = await createHackathon({ status: "rejected", rejectedBy: "rule" });
  await createHackathon();

  const { body } = await request("GET", "/admin/hackathons?status=rejected", { token: admin });
  assert.deepEqual(body.map((hackathon) => hackathon._id), [rejected.id]);

  const wrong = await request("GET", "/admin/hackathons?status=deleted", { token: admin });
  assert.equal(wrong.status, 400);
  assert.equal(wrong.body.message, `${MESSAGES.BAD_REQUEST}: status`);
});

// --- Deciding ---

testWithDatabase("approving puts the event on the public list", MODELS, async () => {
  const { admin } = await setup();
  const hackathon = await createHackathon();
  assert.equal((await request("GET", "/hackathons")).body.length, 0);

  const { status, body } = await review(admin, hackathon._id, { status: "approved" });
  assert.equal(status, 200);
  assert.equal(body.status, "approved");
  assert.equal(body.rejectedBy, null);
  assert.deepEqual((await request("GET", "/hackathons")).body.map((item) => item._id), [hackathon.id]);
});

testWithDatabase("rejecting keeps the reason and marks it as the admin's decision", MODELS, async () => {
  const { admin } = await setup();
  const hackathon = await createHackathon({ status: "approved" });

  const { status, body } = await review(admin, hackathon._id, { status: "rejected", rejectionReason: "É um CTF" });
  assert.equal(status, 200);
  assert.equal(body.status, "rejected");
  assert.equal(body.rejectedBy, "admin");
  assert.equal(body.rejectionReason, "É um CTF");
  assert.equal((await request("GET", "/hackathons")).body.length, 0);
});

testWithDatabase("the admin can fix fields before approving, and the AI review stays", MODELS, async () => {
  const { admin } = await setup();
  const hackathon = await createHackathon({ format: "online" });

  const { status, body } = await review(admin, hackathon._id, {
    status: "approved", name: "Hack Recife 2027", eventStart: "2027-03-02", city: "Recife", format: null,
  });
  assert.equal(status, 200);
  assert.equal(body.name, "Hack Recife 2027");
  assert.equal(body.eventStart, "2027-03-02");
  assert.equal(body.city, "Recife");
  assert.equal(body.format, null);
  assert.equal(body.review.reason, "Hackathon presencial com inscrições abertas.");
  assert.equal(body.dedupeKey, hackathon.dedupeKey);
});

testWithDatabase("the admin can fix the topics, the summary and the prize, or clear them", MODELS, async () => {
  const { admin } = await setup();
  const hackathon = await createHackathon({ topics: ["games"], summary: "Resumo errado.", prize: "US$ 1" });

  const fixed = await review(admin, hackathon._id, {
    topics: ["ai", "health"], summary: "Equipes criam soluções de IA para a saúde.", prize: "R$ 5 mil",
  });
  assert.equal(fixed.status, 200);
  assert.deepEqual(fixed.body.topics, ["ai", "health"]);
  assert.equal(fixed.body.summary, "Equipes criam soluções de IA para a saúde.");
  assert.equal(fixed.body.prize, "R$ 5 mil");

  const cleared = await review(admin, hackathon._id, { topics: [], summary: null, prize: null });
  assert.equal(cleared.status, 200);
  assert.deepEqual(cleared.body.topics, []);
  assert.equal(cleared.body.summary, null);
  assert.equal(cleared.body.prize, null);
});

testWithDatabase("wrong values are a 400 that names the fields, and nothing changes", MODELS, async () => {
  const { admin } = await setup();
  const hackathon = await createHackathon();
  const cases = [
    [{ link: "http://example.com", eventStart: "2027-02-30" }, `${MESSAGES.BAD_REQUEST}: link, eventStart`],
    [{ rejectionReason: "Sem motivo" }, `${MESSAGES.BAD_REQUEST}: rejectionReason`], // only with status "rejected"
    [{ status: "pending" }, `${MESSAGES.BAD_REQUEST}: status`],
    [{ dedupeKey: "other" }, `${MESSAGES.BAD_REQUEST}: dedupeKey`],
    [{ topics: ["ai", "space"] }, `${MESSAGES.BAD_REQUEST}: topics.1`], // not on the site's list
    [{ topics: ["ai", "games", "health", "web3"] }, `${MESSAGES.BAD_REQUEST}: topics`],
    [{ topics: ["ai", "ai"] }, `${MESSAGES.BAD_REQUEST}: topics.1`],
    [{ summary: "a".repeat(501) }, `${MESSAGES.BAD_REQUEST}: summary`],
    [{}, MESSAGES.BAD_REQUEST],
  ];
  for (const [body, message] of cases) {
    const result = await review(admin, hackathon._id, body);
    assert.equal(result.status, 400, JSON.stringify(body));
    assert.equal(result.body.message, message, JSON.stringify(body));
  }
  const unchanged = await Hackathon.findById(hackathon._id);
  assert.equal(unchanged.status, "pending");
  assert.equal(unchanged.link, hackathon.link);
});

testWithDatabase("a review without a JSON body is a 400, never a 500", MODELS, async () => {
  const { admin } = await setup();
  const hackathon = await createHackathon();
  const path = `/admin/hackathons/${hackathon._id}`;
  for (const options of [{}, { rawBody: "status=approved", contentType: "application/x-www-form-urlencoded" }]) {
    const { status, body } = await request("PATCH", path, { token: admin, ...options });
    assert.equal(status, 400, options.contentType || "no body");
    assert.deepEqual(body, { message: MESSAGES.BAD_REQUEST });
  }
  assert.equal((await Hackathon.findById(hackathon._id)).status, "pending");
});

testWithDatabase("an id that does not exist is a 404, one that is not an ObjectId a 400", MODELS, async () => {
  const { admin } = await setup();
  const missing = await review(admin, SOME_ID, { status: "approved" });
  assert.equal(missing.status, 404);
  assert.deepEqual(missing.body, { message: MESSAGES.HACKATHON_NOT_FOUND });

  const bad = await review(admin, "abc", { status: "approved" });
  assert.equal(bad.status, 400);
  assert.equal(bad.body.message, `${MESSAGES.BAD_REQUEST}: hackathonId`);
});
