const {
  test, before, after,
} = require("node:test");
const assert = require("node:assert/strict");
const { once } = require("node:events");
const jwt = require("jsonwebtoken");
const app = require("../app");
const { JWT_SECRET, ALLOWED_ORIGINS } = require("../utils/config");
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

// The site's address in this run: http://localhost:5173 unless ALLOWED_ORIGINS says otherwise.
const [SITE_ORIGIN] = ALLOWED_ORIGINS;

test("responses carry the security, CORS and rate limit headers", async () => {
  const response = await fetch(`${baseUrl}/api/nothing-here`, { headers: { Origin: SITE_ORIGIN } });
  assert.equal(response.headers.get("x-content-type-options"), "nosniff"); // helmet
  assert.equal(response.headers.get("x-powered-by"), null); // helmet hides Express
  assert.equal(response.headers.get("access-control-allow-origin"), SITE_ORIGIN); // cors
  assert.match(response.headers.get("vary"), /Origin/); // a cache must not reuse it for another site
  assert.match(response.headers.get("ratelimit-policy"), /q=100; w=900/); // 100 requests per 900 s
});

test("a site that is not in ALLOWED_ORIGINS gets no CORS permission", async () => {
  const response = await fetch(`${baseUrl}/api/nothing-here`, { headers: { Origin: "https://another-site.example" } });
  assert.equal(response.headers.get("access-control-allow-origin"), null);
});

test("the browser's check before a request with a token is answered for the site", async () => {
  const preflight = (origin) => fetch(`${baseUrl}/api/favorites`, {
    method: "OPTIONS",
    headers: {
      Origin: origin,
      "Access-Control-Request-Method": "POST",
      "Access-Control-Request-Headers": "authorization,content-type",
    },
  });

  const response = await preflight(SITE_ORIGIN);
  assert.equal(response.status, 204);
  assert.equal(response.headers.get("access-control-allow-origin"), SITE_ORIGIN);
  assert.match(response.headers.get("access-control-allow-methods"), /POST/);
  assert.match(response.headers.get("access-control-allow-methods"), /PATCH/);
  assert.match(response.headers.get("access-control-allow-methods"), /DELETE/);
  assert.match(response.headers.get("access-control-allow-headers"), /authorization/);

  const other = await preflight("https://another-site.example");
  assert.equal(other.headers.get("access-control-allow-origin"), null);
});
