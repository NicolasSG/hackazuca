const { Router } = require("express");
const { listForReview, reviewHackathon } = require("../controllers/admin");
const { validateAdminList, validateHackathonReview } = require("../middlewares/validation");
const requireDatabase = require("../middlewares/requireDatabase");
const requireAdmin = require("../middlewares/requireAdmin");

// Mounted at /api/admin, behind auth. Unlike the other routes, the role check comes before the
// validation: it needs the database anyway, and a user who is not an admin gets a 403 without
// learning anything about what these routes accept.
const router = Router();

router.use(requireDatabase, requireAdmin);

router.get("/hackathons", validateAdminList, listForReview);
router.patch("/hackathons/:hackathonId", validateHackathonReview, reviewHackathon);

module.exports = router;
