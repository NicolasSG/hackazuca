// Settings that change between machines. In production they must come from the environment (the
// .env file on the server). In development the defaults below are used, so the API also runs on a
// machine with no .env file at all.

const DEV_DB_URL = "mongodb://localhost:27017/hackathons";
const DEV_JWT_SECRET = "dev-only-secret-never-use-in-production";
// The site's address in development (frontend/, npm run dev).
const DEV_ALLOWED_ORIGINS = "http://localhost:5173";
const REQUIRED_IN_PRODUCTION = ["DB_URL", "JWT_SECRET", "ALLOWED_ORIGINS"];

// "https://a.example/, https://b.example" → ["https://a.example", "https://b.example"]. A browser
// sends its Origin without a trailing slash, so an address typed with one would never match.
function parseOrigins(value) {
  return value
    .split(",")
    .map((origin) => origin.trim().replace(/\/+$/, ""))
    .filter(Boolean);
}

// Empty values count as missing: a copied .env.example has `JWT_SECRET=` with nothing after it.
function buildConfig(env) {
  // Vercel sets VERCEL=1 in its functions: the app is imported there instead of started, and
  // the filesystem is read-only, so the database connection and the logs work differently.
  const isVercel = Boolean(env.VERCEL);
  // On Vercel the development defaults are never used, whatever NODE_ENV says: the JWT secret
  // in this file is public, so a deploy without its own secret must stop instead.
  const isProduction = env.NODE_ENV === "production" || isVercel;
  if (isProduction) {
    const missing = REQUIRED_IN_PRODUCTION.filter((name) => !env[name]);
    if (missing.length > 0) {
      throw new Error(`Missing in production: ${missing.join(", ")}`);
    }
  }

  return {
    isProduction,
    isVercel,
    PORT: Number(env.PORT) || 3000,
    DB_URL: env.DB_URL || DEV_DB_URL,
    JWT_SECRET: env.JWT_SECRET || DEV_JWT_SECRET,
    // The sites a browser may call the API from (the cors middleware in app.js), comma-separated.
    ALLOWED_ORIGINS: parseOrigins(env.ALLOWED_ORIGINS || DEV_ALLOWED_ORIGINS),
    // Requests one IP address may make per window before getting 429.
    RATE_LIMIT: { windowMs: 15 * 60 * 1000, limit: 100 },
    // How long a login lasts before the user has to sign in again.
    JWT_EXPIRES_IN: "7d",
    // bcrypt cost: each +1 doubles the time to hash (and to try passwords). 10 takes ~50 ms.
    PASSWORD_SALT_ROUNDS: 10,
  };
}

module.exports = { ...buildConfig(process.env), buildConfig };
