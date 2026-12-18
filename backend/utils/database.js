const mongoose = require("mongoose");
const { attachDatabasePool } = require("@vercel/functions");
const { DB_URL, isVercel } = require("./config");

// maxIdleTimeMS closes connections idle for 5 s. On Vercel an instance is suspended between
// requests and its timers stop, so attachDatabasePool keeps it alive until those idle
// connections are closed, instead of leaving dead ones behind after the suspension.
const OPTIONS = { serverSelectionTimeoutMS: 5000, maxIdleTimeMS: 5000 };

// One shared connection. Locally `npm start` opens it before listening. On Vercel the app is
// imported, never started, so the first request that needs the database opens it. If it fails,
// the cache is cleared and the next request tries again, instead of the instance staying broken.
let connection = null;

function connectDatabase() {
  if (!connection) {
    connection = mongoose.connect(DB_URL, OPTIONS)
      .then(() => {
        if (isVercel) attachDatabasePool(mongoose.connection.getClient());
      })
      .catch((err) => {
        connection = null;
        throw err;
      });
  }
  return connection;
}

module.exports = { connectDatabase };
