const { test } = require("node:test");
const assert = require("node:assert/strict");
const { buildConfig } = require("../utils/config");

test("in development the API runs with no environment variables at all", () => {
  const config = buildConfig({});
  assert.equal(config.isProduction, false);
  assert.equal(config.PORT, 3000);
  assert.equal(config.DB_URL, "mongodb://localhost:27017/hackathons");
  assert.ok(config.JWT_SECRET.length > 0);
});

test("empty values from a copied .env.example fall back to the development defaults", () => {
  const config = buildConfig({ NODE_ENV: "", PORT: "", DB_URL: "", JWT_SECRET: "" });
  assert.equal(config.PORT, 3000);
  assert.equal(config.DB_URL, "mongodb://localhost:27017/hackathons");
  assert.equal(config.JWT_SECRET, buildConfig({}).JWT_SECRET);
});

test("in production DB_URL and JWT_SECRET must come from the environment", () => {
  assert.throws(() => buildConfig({ NODE_ENV: "production" }), /Missing in production: DB_URL, JWT_SECRET/);
  assert.throws(
    () => buildConfig({ NODE_ENV: "production", DB_URL: "mongodb://db.example/hackathons", JWT_SECRET: "" }),
    /Missing in production: JWT_SECRET$/,
  );

  const config = buildConfig({
    NODE_ENV: "production", PORT: "8080", DB_URL: "mongodb://db.example/hackathons", JWT_SECRET: "a-long-secret",
  });
  assert.equal(config.isProduction, true);
  assert.equal(config.PORT, 8080);
  assert.equal(config.DB_URL, "mongodb://db.example/hackathons");
  assert.equal(config.JWT_SECRET, "a-long-secret");
});

test("the error for missing settings names them without showing any value", () => {
  const env = { NODE_ENV: "production", DB_URL: "mongodb://user:password@db.example/hackathons" };
  assert.throws(() => buildConfig(env), (err) => !err.message.includes("password"));
});
