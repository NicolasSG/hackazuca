// For test files that need MongoDB. Such a file sets process.env.DB_URL to its own
// hackathons-test-<name> database on its first line, before anything loads the config:
// node --test runs files in parallel, so two files must never share a database.
const { test, after } = require("node:test");
const mongoose = require("mongoose");
const { DB_URL } = require("../../utils/config");
const { connectDatabase } = require("../../utils/database");

// These tests delete every document of the models they use: never against the real database.
if (!/\/hackathons-test-[\w-]+$/.test(DB_URL)) {
  throw new Error("Set process.env.DB_URL to a hackathons-test-<name> database before requiring the app");
}

let ready = null;

// Connects once per file, makes sure the indexes exist (the unique email index) and empties the
// models' collections. Resolves false when MongoDB is not running, so the tests are skipped
// instead of failing on a machine without it.
function databaseReady(models) {
  if (!ready) {
    ready = (async () => {
      try {
        await connectDatabase();
      } catch {
        return false;
      }
      await Promise.all(models.map(async (model) => {
        await model.init();
        await model.deleteMany({});
      }));
      return true;
    })();
  }
  return ready;
}

// Like test(), but reported as skipped when MongoDB is not running.
function testWithDatabase(name, models, fn) {
  test(name, async (t) => {
    if (!(await databaseReady(models))) {
      t.skip("MongoDB is not running");
      return;
    }
    await fn(t);
  });
}

// Closes the connection, or the test process would stay open waiting for it.
after(() => mongoose.disconnect());

module.exports = { testWithDatabase };
