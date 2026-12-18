const { Router } = require("express");
const { getHackathons } = require("../controllers/hackathons");
const requireDatabase = require("../middlewares/requireDatabase");

// Mounted at /api/hackathons, before auth: the site's home page lists the events without a
// login (decided by Nicolas on 2026-12-18; see docs/decisions.md).
const router = Router();

router.get("/", requireDatabase, getHackathons);

module.exports = router;
