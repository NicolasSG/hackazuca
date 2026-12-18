const { Router } = require("express");
const { getCurrentUser } = require("../controllers/users");
const requireDatabase = require("../middlewares/requireDatabase");

// Mounted at /api/users, behind auth (routes/index.js).
const router = Router();

router.get("/me", requireDatabase, getCurrentUser);

module.exports = router;
