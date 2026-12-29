const { test } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { execFile } = require("node:child_process");
const { promisify } = require("node:util");
const mongoose = require("mongoose");
const { buildConfig } = require("../utils/config");
const { connectDatabase } = require("../utils/database");
const requireDatabase = require("../middlewares/requireDatabase");

const run = promisify(execFile);
const BACKEND_DIR = path.join(__dirname, "..");

// What the Vercel project's Environment Variables must provide.
const VERCEL_ENV = {
  VERCEL: "1",
  DB_URL: "mongodb://127.0.0.1:27017/hackathons-test",
  JWT_SECRET: "test-secret",
  ALLOWED_ORIGINS: "https://site.example",
};

test("the config knows when it runs on Vercel", () => {
  assert.equal(buildConfig({}).isVercel, false);
  assert.equal(buildConfig(VERCEL_ENV).isVercel, true);
});

test("on Vercel the development defaults are never used, even without NODE_ENV", () => {
  assert.throws(() => buildConfig({ VERCEL: "1" }), /Missing in production: DB_URL, JWT_SECRET, ALLOWED_ORIGINS$/);
  const config = buildConfig(VERCEL_ENV);
  assert.equal(config.isProduction, true);
  assert.equal(config.JWT_SECRET, "test-secret");
  assert.deepEqual(config.ALLOWED_ORIGINS, ["https://site.example"]);
});

// The two database tests share one cached connection and run in this order: a failure is not
// cached, so the second test starts with no connection.
test("requireDatabase hands a connection error to the error handler", async (t) => {
  t.mock.method(mongoose, "connect", async () => { throw new Error("connect ECONNREFUSED"); });

  const passed = [];
  await requireDatabase({}, {}, (err) => passed.push(err));
  assert.equal(passed.length, 1);
  assert.match(passed[0].message, /ECONNREFUSED/);
});

test("a failed database connection is tried again on the next request, a good one is reused", async (t) => {
  const connect = t.mock.method(mongoose, "connect", async () => {
    if (connect.mock.callCount() === 0) throw new Error("connect ECONNREFUSED");
  });

  await assert.rejects(connectDatabase(), /ECONNREFUSED/);
  await connectDatabase(); // second try: a new connect() call, which works
  await connectDatabase(); // already connected: no new call
  assert.equal(connect.mock.callCount(), 2);

  const passed = [];
  await requireDatabase({}, {}, (err) => passed.push(err));
  assert.deepEqual(passed, [undefined]); // next() with no error: the route runs
});

test("on Vercel the app logs to the console and trusts one proxy hop", async () => {
  // A separate process, because the logger picks its transport when it is first loaded.
  const script = `
    const app = require("./app");
    const server = app.listen(0, async () => {
      const response = await fetch("http://127.0.0.1:" + server.address().port + "/nothing-here");
      console.log("STATUS " + response.status + " TRUST " + app.get("trust proxy"));
      server.close();
    });`;
  const { stdout, stderr } = await run(process.execPath, ["-e", script], {
    cwd: BACKEND_DIR,
    env: { ...process.env, ...VERCEL_ENV },
  });
  const output = stdout + stderr;
  assert.match(output, /STATUS 404 TRUST 1/);
  assert.match(output, /"message":"GET \/nothing-here 404/); // request log line
  assert.match(output, /"message":"GET \/nothing-here: Rota não encontrada"/); // error log line
});

test("the app loads without require() of ES modules, as in Vercel's function loader", async () => {
  // Vercel's loader cannot require() an ES module: the first deploy failed with ERR_REQUIRE_ESM on
  // celebrate 16. --no-experimental-require-module makes Node refuse it the same way, so any
  // dependency that is an ES module fails here before it fails on Vercel.
  const script = 'require("./app"); console.log("LOADED"); process.exit(0);';
  const { stdout } = await run(process.execPath, ["--no-experimental-require-module", "-e", script], {
    cwd: BACKEND_DIR,
    env: { ...process.env, ...VERCEL_ENV },
  });
  assert.match(stdout, /LOADED/);
});
