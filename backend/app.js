const path = require("node:path");

// Loads backend/.env before anything reads process.env. With no .env file (development, a
// reviewer's machine) it does nothing, and utils/config.js uses its defaults.
require("dotenv").config({ path: path.join(__dirname, ".env"), quiet: true });

const express = require("express");
const helmet = require("helmet");
const cors = require("cors");
const mongoose = require("mongoose");
const { PORT, isVercel, ALLOWED_ORIGINS } = require("./utils/config");
const { connectDatabase } = require("./utils/database");
const limiter = require("./middlewares/limiter");
const { requestLogger, errorLogger } = require("./middlewares/logger");
const errorHandler = require("./middlewares/errorHandler");
const routes = require("./routes");

const app = express();

// On Vercel every request passes through its proxy, which puts the client's IP in
// X-Forwarded-For. Trusting that one hop makes req.ip the client's address, so the rate limit
// counts each user apart instead of all of them as Vercel's own IP.
if (isVercel) app.set("trust proxy", 1);

app.use(helmet()); // security headers on every response, errors included
// The site runs on another origin than the API, so the browser asks before letting it read the
// answers. Only the addresses in ALLOWED_ORIGINS get the permission; any other site's request
// gets no Access-Control-Allow-Origin header, and the browser blocks it. Requests without an
// Origin (curl, the scripts) are not affected: only browsers enforce CORS.
app.use(cors({ origin: ALLOWED_ORIGINS }));
app.use(requestLogger); // before the body parser, so a request with broken JSON is logged too
app.use(limiter); // before parsing, so a flood of requests costs as little as possible
app.use(express.json());
app.use(routes);
app.use(errorLogger); // logs every error, then passes it on
app.use(errorHandler); // must be the last one

async function start() {
  await connectDatabase();
  await new Promise((resolve, reject) => {
    app.listen(PORT, (error) => (error ? reject(error) : resolve()));
  });
  console.log(`API running at http://localhost:${PORT}/api`);
}

// `npm run start` and `npm run dev` run this file directly. Vercel and the tests only import
// the exported app: no port is opened here, and the database connects on the first request
// that needs it (middlewares/requireDatabase.js).
if (require.main === module) {
  start().catch(async (err) => {
    // err.message never includes DB_URL, which holds the database password in production.
    console.error(`Could not start the API: ${err.message}`);
    await mongoose.disconnect();
    process.exitCode = 1;
  });
}

module.exports = app;
