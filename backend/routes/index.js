const { Router } = require("express");
const { NotFoundError } = require("../errors");
const { MESSAGES } = require("../utils/constants");

// Every route is connected here, and app.js mounts this router. The API lives under /api.
const router = Router();
const api = Router();

// Next steps add /signup, /signin and /users (step 3), /favorites (step 4), and /hackathons and
// /admin (step 5) to `api`, each behind middlewares/requireDatabase.js (needed on Vercel).

router.use("/api", api);

// Any other path, inside /api or not, gets a JSON 404 through the central error handler.
router.use((req, res, next) => {
  next(new NotFoundError(MESSAGES.ROUTE_NOT_FOUND));
});

module.exports = router;
