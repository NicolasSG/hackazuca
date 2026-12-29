const { test } = require("node:test");
const assert = require("node:assert/strict");
const { buildConfig } = require("../utils/config");

test("in development the API runs with no environment variables at all", () => {
  const config = buildConfig({});
  assert.equal(config.isProduction, false);
  assert.equal(config.PORT, 3000);
  assert.equal(config.DB_URL, "mongodb://localhost:27017/hackathons");
  assert.ok(config.JWT_SECRET.length > 0);
  assert.deepEqual(config.ALLOWED_ORIGINS, ["http://localhost:5173"]);
});

test("empty values from a copied .env.example fall back to the development defaults", () => {
  const config = buildConfig({
    NODE_ENV: "", PORT: "", DB_URL: "", JWT_SECRET: "", ALLOWED_ORIGINS: "",
  });
  assert.equal(config.PORT, 3000);
  assert.equal(config.DB_URL, "mongodb://localhost:27017/hackathons");
  assert.equal(config.JWT_SECRET, buildConfig({}).JWT_SECRET);
  assert.deepEqual(config.ALLOWED_ORIGINS, ["http://localhost:5173"]);
});

test("ALLOWED_ORIGINS is a comma-separated list, without spaces or a trailing slash", () => {
  const config = buildConfig({
    ALLOWED_ORIGINS: " https://hackazuca-frontend.vercel.app/ , http://localhost:5173,,",
  });
  assert.deepEqual(config.ALLOWED_ORIGINS, ["https://hackazuca-frontend.vercel.app", "http://localhost:5173"]);
});

test("in production DB_URL, JWT_SECRET and ALLOWED_ORIGINS must come from the environment", () => {
  assert.throws(
    () => buildConfig({ NODE_ENV: "production" }),
    /Missing in production: DB_URL, JWT_SECRET, ALLOWED_ORIGINS$/,
  );
  assert.throws(
    () => buildConfig({
      NODE_ENV: "production", DB_URL: "mongodb://db.example/hackathons", JWT_SECRET: "", ALLOWED_ORIGINS: "https://site.example",
    }),
    /Missing in production: JWT_SECRET$/,
  );
  assert.throws(
    () => buildConfig({ NODE_ENV: "production", DB_URL: "mongodb://db.example/hackathons", JWT_SECRET: "a-long-secret" }),
    /Missing in production: ALLOWED_ORIGINS$/,
  );

  const config = buildConfig({
    NODE_ENV: "production",
    PORT: "8080",
    DB_URL: "mongodb://db.example/hackathons",
    JWT_SECRET: "a-long-secret",
    ALLOWED_ORIGINS: "https://site.example",
  });
  assert.equal(config.isProduction, true);
  assert.equal(config.PORT, 8080);
  assert.equal(config.DB_URL, "mongodb://db.example/hackathons");
  assert.equal(config.JWT_SECRET, "a-long-secret");
  assert.deepEqual(config.ALLOWED_ORIGINS, ["https://site.example"]);
});

test("the error for missing settings names them without showing any value", () => {
  const env = { NODE_ENV: "production", DB_URL: "mongodb://user:password@db.example/hackathons" };
  assert.throws(() => buildConfig(env), (err) => !err.message.includes("password"));
});
