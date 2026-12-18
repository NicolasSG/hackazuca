const {
  test, before, after,
} = require("node:test");
const assert = require("node:assert/strict");
const { once } = require("node:events");
const jwt = require("jsonwebtoken");
const app = require("../app");
const { JWT_SECRET } = require("../utils/config");
const { MESSAGES } = require("../utils/constants");

// The real app on a free port, without a database: these routes do not use it.
let server;
let baseUrl;

before(async () => {
  server = app.listen(0);
  await once(server, "listening");
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(() => {
  server.close();
});

test("an unknown path inside /api is a JSON 404 for a logged-in user", async () => {
  const token = jwt.sign({ _id: "65a1b2c3d4e5f60718293a4b" }, JWT_SECRET);
  const response = await fetch(`${baseUrl}/api/nothing-here`, { headers: { Authorization: `Bearer ${token}` } });
  assert.equal(response.status, 404);
  assert.match(response.headers.get("content-type"), /application\/json/);
  assert.deepEqual(await response.json(), { message: MESSAGES.ROUTE_NOT_FOUND });
});

test("without a login any other path inside /api is a 401, so routes stay protected by default", async () => {
  const response = await fetch(`${baseUrl}/api/nothing-here`);
  assert.equal(response.status, 401);
  assert.deepEqual(await response.json(), { message: MESSAGES.UNAUTHORIZED });
});

test("a path outside /api is a JSON 404 too, not Express's HTML page", async () => {
  const response = await fetch(`${baseUrl}/users/me`);
  assert.equal(response.status, 404);
  assert.deepEqual(await response.json(), { message: MESSAGES.ROUTE_NOT_FOUND });
});

test("a body that is not valid JSON is a 400 with our message", async () => {
  const response = await fetch(`${baseUrl}/api/signup`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: '{"email": "a@b.com",',
  });
  assert.equal(response.status, 400);
  assert.deepEqual(await response.json(), { message: MESSAGES.INVALID_JSON });
});

test("responses carry the security, CORS and rate limit headers", async () => {
  const response = await fetch(`${baseUrl}/api/nothing-here`, { headers: { Origin: "http://localhost:5173" } });
  assert.equal(response.headers.get("x-content-type-options"), "nosniff"); // helmet
  assert.equal(response.headers.get("x-powered-by"), null); // helmet hides Express
  assert.equal(response.headers.get("access-control-allow-origin"), "*"); // cors
  assert.match(response.headers.get("ratelimit-policy"), /q=100; w=900/); // 100 requests per 900 s
});
