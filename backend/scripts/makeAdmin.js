// Gives a user the admin role: npm run make-admin -- <email>
// It is a script, not an API route, so no request can make anyone an admin. It uses the
// database in DB_URL (backend/.env), so the same command works locally and, after the deploy,
// on Atlas. The user must have signed up first.
const path = require("node:path");

require("dotenv").config({ path: path.join(__dirname, "..", ".env"), quiet: true });

const mongoose = require("mongoose");
const User = require("../models/user");
const { connectDatabase } = require("../utils/database");

async function makeAdmin(email) {
  const user = await User.findOneAndUpdate(
    { email: email.trim().toLowerCase() },
    { role: "admin" },
    { returnDocument: "after" },
  );
  if (!user) throw new Error(`No user has the email ${email}. Sign up on the site first.`);
  return user;
}

async function main() {
  const [email] = process.argv.slice(2);
  if (!email) throw new Error("Usage: npm run make-admin -- <email>");
  await connectDatabase();
  const user = await makeAdmin(email);
  // Host and database name only: DB_URL itself holds the password on Atlas.
  const { host, name } = mongoose.connection;
  console.log(`${user.email} is now an admin (database "${name}" on ${host}).`);
}

if (require.main === module) {
  main()
    .catch((err) => {
      console.error(err.message);
      process.exitCode = 1;
    })
    .finally(() => mongoose.disconnect());
}

module.exports = { makeAdmin };
