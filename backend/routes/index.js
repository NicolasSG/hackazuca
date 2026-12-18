const { Router } = require("express");
const usersRouter = require("./users");
const favoritesRouter = require("./favorites");
const { createUser, login } = require("../controllers/users");
const { validateSignup, validateSignin, validateAuthHeader } = require("../middlewares/validation");
const auth = require("../middlewares/auth");
const requireDatabase = require("../middlewares/requireDatabase");
const { NotFoundError } = require("../errors");
const { MESSAGES } = require("../utils/constants");

// Every route is connected here, and app.js mounts this router. The API lives under /api.
// Order inside every route, here and in users.js and favorites.js: validation first (a bad
// request never opens a database connection), then requireDatabase (needed on Vercel), then
// the controller.
const router = Router();
const api = Router();

// Public: the only routes that work without a login. Step 5 adds GET /hackathons here.
api.post("/signup", validateSignup, requireDatabase, createUser);
api.post("/signin", validateSignin, requireDatabase, login);

// Every route below needs a valid token, including the ones added later.
api.use(validateAuthHeader, auth);

api.use("/users", usersRouter);
api.use("/favorites", favoritesRouter);
// Step 5 adds /admin.

router.use("/api", api);

// Any other path, inside /api or not, gets a JSON 404 through the central error handler.
// Inside /api it is reached only with a valid token: without one the answer is 401.
router.use((req, res, next) => {
  next(new NotFoundError(MESSAGES.ROUTE_NOT_FOUND));
});

module.exports = router;
