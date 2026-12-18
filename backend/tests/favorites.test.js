// Its own throwaway database, set before anything loads the config (see helpers/testDatabase.js).
process.env.DB_URL = "mongodb://127.0.0.1:27017/hackathons-test-favorites";

const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { once } = require("node:events");
const jwt = require("jsonwebtoken");
const { testWithDatabase } = require("./helpers/testDatabase");
const app = require("../app");
const User = require("../models/user");
const Hackathon = require("../models/hackathon");
const Favorite = require("../models/favorite");
const { JWT_SECRET } = require("../utils/config");
const { MESSAGES, PUBLIC_HACKATHON_FIELDS } = require("../utils/constants");

const MODELS = [User, Hackathon, Favorite];
const SOME_ID = "65a1b2c3d4e5f60718293a4b";

let server;
let baseUrl;

before(async () => {
  server = app.listen(0);
  await once(server, "listening");
  baseUrl = `http://127.0.0.1:${server.address().port}/api`;
});

after(() => {
  server.close();
});

async function request(method, path, { body, token } = {}) {
  const headers = {};
  if (body) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await fetch(`${baseUrl}${path}`, { method, headers, body: body && JSON.stringify(body) });
  const text = await response.text();
  return { status: response.status, body: text ? JSON.parse(text) : null };
}

const tokenFor = (user) => jwt.sign({ _id: user._id.toString() }, JWT_SECRET);

// Two users and four hackathons, created once; each test empties the favorites first.
let fixtures = null;

async function setup() {
  if (!fixtures) {
    const [ana, bruno] = await User.create([
      { email: "ana@example.com", password: "not-a-real-hash", name: "Ana" },
      { email: "bruno@example.com", password: "not-a-real-hash", name: "Bruno" },
    ]);
    const event = (name, status) => ({ name, link: `https://example.com/${name}`, dedupeKey: name, status });
    const [open, other, pending, rejected] = await Hackathon.create([
      { ...event("open-hack", "approved"), city: "Recife", eventStart: "2027-03-01" },
      event("other-hack", "approved"),
      event("pending-hack", "pending"),
      event("rejected-hack", "rejected"),
    ]);
    fixtures = {
      ana: tokenFor(ana),
      bruno: tokenFor(bruno),
      open: open._id.toString(),
      other: other._id.toString(),
      pending: pending._id.toString(),
      rejected: rejected._id.toString(),
    };
  }
  await Favorite.deleteMany({});
  return fixtures;
}

const save = (token, hackathonId) => request("POST", "/favorites", { token, body: { hackathonId } });

// --- Without a database: these requests stop at the login or the validation ---

test("every favorites route needs a login", async () => {
  for (const [method, path] of [["GET", "/favorites"], ["POST", "/favorites"], ["DELETE", `/favorites/${SOME_ID}`]]) {
    const { status } = await request(method, path);
    assert.equal(status, 401, `${method} ${path}`);
  }
});

test("a bad hackathon id or an extra field in the body is a 400", async () => {
  const token = jwt.sign({ _id: SOME_ID }, JWT_SECRET);
  const badId = await request("POST", "/favorites", { token, body: { hackathonId: "abc" } });
  assert.equal(badId.status, 400);
  assert.equal(badId.body.message, `${MESSAGES.BAD_REQUEST}: hackathonId`);

  // The owner always comes from the token: sending one is refused.
  const withOwner = await request("POST", "/favorites", { token, body: { hackathonId: SOME_ID, owner: SOME_ID } });
  assert.equal(withOwner.status, 400);
  assert.equal(withOwner.body.message, `${MESSAGES.BAD_REQUEST}: owner`);
});

test("a bad favorite id in the URL is a 400", async () => {
  const token = jwt.sign({ _id: SOME_ID }, JWT_SECRET);
  const { status, body } = await request("DELETE", "/favorites/abc", { token });
  assert.equal(status, 400);
  assert.equal(body.message, `${MESSAGES.BAD_REQUEST}: favoriteId`);
});

// --- With the test database ---

testWithDatabase("saving an approved hackathon returns it with its public fields only", MODELS, async () => {
  const { ana, open } = await setup();
  const { status, body } = await save(ana, open);
  assert.equal(status, 201);
  assert.deepEqual(Object.keys(body).sort(), ["_id", "createdAt", "hackathon"]);
  assert.equal(body.hackathon._id, open);
  assert.equal(body.hackathon.city, "Recife");

  const allowed = new Set(["_id", ...PUBLIC_HACKATHON_FIELDS.split(" ")]);
  const extra = Object.keys(body.hackathon).filter((key) => !allowed.has(key));
  assert.deepEqual(extra, [], "no status, review, dedupeKey or other admin field");
});

testWithDatabase("saving the same hackathon twice is a 409", MODELS, async () => {
  const { ana, open } = await setup();
  await save(ana, open);
  const { status, body } = await save(ana, open);
  assert.equal(status, 409);
  assert.deepEqual(body, { message: MESSAGES.FAVORITE_EXISTS });
});

testWithDatabase("pending, rejected and unknown hackathons are a 404, with the same message", MODELS, async () => {
  const { ana, pending, rejected } = await setup();
  for (const hackathonId of [pending, rejected, SOME_ID]) {
    const { status, body } = await save(ana, hackathonId);
    assert.equal(status, 404);
    assert.deepEqual(body, { message: MESSAGES.HACKATHON_NOT_FOUND });
  }
  assert.equal(await Favorite.countDocuments(), 0);
});

testWithDatabase("each user sees only their own favorites, newest first", MODELS, async () => {
  const {
    ana, bruno, open, other,
  } = await setup();
  await save(ana, open);
  await save(ana, other);
  await save(bruno, open);

  const { status, body } = await request("GET", "/favorites", { token: ana });
  assert.equal(status, 200);
  assert.deepEqual(body.map((favorite) => favorite.hackathon._id), [other, open]);

  const brunos = await request("GET", "/favorites", { token: bruno });
  assert.deepEqual(brunos.body.map((favorite) => favorite.hackathon._id), [open]);
});

testWithDatabase("a favorite whose hackathon is no longer approved is left out of the list", MODELS, async () => {
  const { ana, open, other } = await setup();
  await save(ana, open);
  await save(ana, other);
  await Hackathon.updateOne({ _id: other }, { status: "rejected" });

  const { body } = await request("GET", "/favorites", { token: ana });
  assert.deepEqual(body.map((favorite) => favorite.hackathon._id), [open]);
  await Hackathon.updateOne({ _id: other }, { status: "approved" });
});

testWithDatabase("a user deletes their own favorite by its _id", MODELS, async () => {
  const { ana, open } = await setup();
  const { body: favorite } = await save(ana, open);

  const { status, body } = await request("DELETE", `/favorites/${favorite._id}`, { token: ana });
  assert.equal(status, 200);
  assert.deepEqual(body, { message: MESSAGES.FAVORITE_DELETED });
  assert.equal(await Favorite.countDocuments(), 0);
});

testWithDatabase("deleting another user's favorite is a 403 and it stays", MODELS, async () => {
  const { ana, bruno, open } = await setup();
  const { body: favorite } = await save(ana, open);

  const { status, body } = await request("DELETE", `/favorites/${favorite._id}`, { token: bruno });
  assert.equal(status, 403);
  assert.deepEqual(body, { message: MESSAGES.FAVORITE_FORBIDDEN });
  assert.equal(await Favorite.countDocuments({ _id: favorite._id }), 1);
});

testWithDatabase("deleting a favorite that does not exist is a 404", MODELS, async () => {
  const { ana } = await setup();
  const { status, body } = await request("DELETE", `/favorites/${SOME_ID}`, { token: ana });
  assert.equal(status, 404);
  assert.deepEqual(body, { message: MESSAGES.FAVORITE_NOT_FOUND });
});
