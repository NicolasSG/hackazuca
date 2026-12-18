// Its own throwaway database, set before anything loads the config (see helpers/testDatabase.js).
process.env.DB_URL = "mongodb://127.0.0.1:27017/hackathons-test-users";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { testWithDatabase } = require("./helpers/testDatabase");
const { startApi } = require("./helpers/api");
const app = require("../app");
const User = require("../models/user");
const { JWT_SECRET } = require("../utils/config");
const { MESSAGES } = require("../utils/constants");

const request = startApi(app);

const newUser = (email) => ({ email, password: "uma-senha-longa", name: "Ana Souza" });

// --- Without a database: these requests stop before any database access ---

test("the user model rejects a bad email, a short name and an unknown role", async () => {
  const user = new User({ email: "not-an-email", password: "hash", name: "A", role: "owner" });
  const err = await user.validate().catch((error) => error);
  assert.deepEqual(Object.keys(err.errors).sort(), ["email", "name", "role"]);
});

test("a user sent to the client has only _id, email, name and role", () => {
  const user = new User({ email: "Ana@Example.com", password: "$2b$10$hash", name: "Ana" });
  assert.deepEqual(Object.keys(user.toJSON()), ["_id", "email", "name", "role"]);
  assert.equal(user.toJSON().email, "ana@example.com");
  assert.equal(JSON.stringify(user).includes("hash"), false);
});

test("signup with invalid data is a 400 that names the wrong fields", async () => {
  const { status, body } = await request("POST", "/signup", {
    body: { email: "ana@", password: "curta", name: "A" },
  });
  assert.equal(status, 400);
  assert.equal(body.message, `${MESSAGES.BAD_REQUEST}: email, password, name`);
});

// Express 5 leaves req.body undefined when there is no JSON body; validation must still stop it.
test("signup and signin without a JSON body are a 400, never a 500", async () => {
  const cases = [
    ["no body", {}],
    ["text/plain, Postman's default for raw", {
      rawBody: JSON.stringify(newUser("ana@example.com")), contentType: "text/plain",
    }],
    ["a form", {
      rawBody: "email=ana%40example.com&password=uma-senha-longa&name=Ana",
      contentType: "application/x-www-form-urlencoded",
    }],
  ];
  for (const path of ["/signup", "/signin"]) {
    for (const [label, options] of cases) {
      const { status, body } = await request("POST", path, options);
      assert.equal(status, 400, `${path}, ${label}`);
      assert.deepEqual(body, { message: MESSAGES.BAD_REQUEST }, `${path}, ${label}`);
    }
  }
});

test("nobody can make themselves admin at signup: unknown fields are refused", async () => {
  const { status, body } = await request("POST", "/signup", { body: { ...newUser("eve@example.com"), role: "admin" } });
  assert.equal(status, 400);
  assert.equal(body.message, `${MESSAGES.BAD_REQUEST}: role`);
});

test("/users/me without a valid token is a 401", async () => {
  const anyId = "65a1b2c3d4e5f60718293a4b";
  const cases = [
    ["no header", undefined],
    ["not a JWT", "abc"],
    ["signed with another secret", jwt.sign({ _id: anyId }, "another-secret")],
    ["signed with another algorithm", jwt.sign({ _id: anyId }, JWT_SECRET, { algorithm: "HS512" })],
  ];
  for (const [label, token] of cases) {
    const { status, body } = await request("GET", "/users/me", { token });
    assert.equal(status, 401, label);
    assert.deepEqual(body, { message: MESSAGES.UNAUTHORIZED }, label);
  }
});

test("an expired token says the session expired", async () => {
  const token = jwt.sign({ _id: "65a1b2c3d4e5f60718293a4b", exp: Math.floor(Date.now() / 1000) - 60 }, JWT_SECRET);
  const { status, body } = await request("GET", "/users/me", { token });
  assert.equal(status, 401);
  assert.deepEqual(body, { message: MESSAGES.SESSION_EXPIRED });
});

// --- With the test database ---

testWithDatabase("signup creates the user and never returns the password", [User], async () => {
  const { status, body, text } = await request("POST", "/signup", { body: newUser("Ana@Example.com") });
  assert.equal(status, 201);
  assert.deepEqual(Object.keys(body), ["_id", "email", "name", "role"]);
  assert.equal(body.email, "ana@example.com");
  assert.equal(body.role, "user");
  assert.equal(text.includes("password") || text.includes("$2"), false);
});

testWithDatabase("the password is stored as a bcrypt hash", [User], async () => {
  await request("POST", "/signup", { body: newUser("hash@example.com") });
  const stored = await User.findOne({ email: "hash@example.com" }).select("+password");
  assert.notEqual(stored.password, "uma-senha-longa");
  assert.equal(await bcrypt.compare("uma-senha-longa", stored.password), true);
});

testWithDatabase("a second account with the same email is a 409, whatever the case", [User], async () => {
  await request("POST", "/signup", { body: newUser("dup@example.com") });
  const { status, body } = await request("POST", "/signup", { body: newUser("DUP@example.com") });
  assert.equal(status, 409);
  assert.deepEqual(body, { message: MESSAGES.EMAIL_TAKEN });
  assert.equal(await User.countDocuments({ email: "dup@example.com" }), 1);
});

testWithDatabase("signin returns a JWT for the user, valid for 7 days", [User], async () => {
  const created = await request("POST", "/signup", { body: newUser("login@example.com") });
  const { status, body } = await request("POST", "/signin", {
    body: { email: "LOGIN@example.com", password: "uma-senha-longa" },
  });
  assert.equal(status, 200);
  assert.deepEqual(Object.keys(body), ["token"]);
  const payload = jwt.verify(body.token, JWT_SECRET);
  assert.equal(payload._id, created.body._id);
  assert.equal(payload.exp - payload.iat, 7 * 24 * 60 * 60);
});

testWithDatabase("a wrong password and an unknown email get the same 401", [User], async () => {
  await request("POST", "/signup", { body: newUser("someone@example.com") });
  const wrongPassword = await request("POST", "/signin", {
    body: { email: "someone@example.com", password: "outra-senha-qualquer" },
  });
  const unknownEmail = await request("POST", "/signin", {
    body: { email: "nobody@example.com", password: "uma-senha-longa" },
  });
  for (const result of [wrongPassword, unknownEmail]) {
    assert.equal(result.status, 401);
    assert.deepEqual(result.body, { message: MESSAGES.WRONG_CREDENTIALS });
  }
});

// Without this, an unknown email would skip bcrypt and answer faster than a wrong password, and
// the response time would tell which emails have accounts.
testWithDatabase("an unknown email goes through bcrypt too, with a hash of the same cost", [User], async (t) => {
  await request("POST", "/signup", { body: newUser("timing@example.com") });
  const compare = t.mock.method(bcrypt, "compare");
  const signin = (email, password) => request("POST", "/signin", { body: { email, password } });

  await signin("timing@example.com", "outra-senha-qualquer");
  await signin("nobody-else@example.com", "outra-senha-qualquer");
  assert.equal(compare.mock.callCount(), 2);
  const [realHash, hashForNoAccount] = compare.mock.calls.map((call) => call.arguments[1]);
  assert.equal(bcrypt.getRounds(hashForNoAccount), bcrypt.getRounds(realHash));

  // That hash's password does not open anything: there is no account to open.
  const { status } = await signin("nobody-else@example.com", "no account has this password");
  assert.equal(status, 401);
});

testWithDatabase("/users/me returns the logged-in user's email and name", [User], async () => {
  await request("POST", "/signup", { body: newUser("me@example.com") });
  const { body: { token } } = await request("POST", "/signin", {
    body: { email: "me@example.com", password: "uma-senha-longa" },
  });
  const { status, body } = await request("GET", "/users/me", { token });
  assert.equal(status, 200);
  assert.equal(body.email, "me@example.com");
  assert.equal(body.name, "Ana Souza");
  assert.equal(body.role, "user");
  assert.equal("password" in body, false);
});

testWithDatabase("a valid token for a deleted user is a 404", [User], async () => {
  const created = await request("POST", "/signup", { body: newUser("gone@example.com") });
  const token = jwt.sign({ _id: created.body._id }, JWT_SECRET);
  await User.deleteOne({ _id: created.body._id });
  const { status, body } = await request("GET", "/users/me", { token });
  assert.equal(status, 404);
  assert.deepEqual(body, { message: MESSAGES.USER_NOT_FOUND });
});
