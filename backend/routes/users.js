const { Router } = require("express");
const { getCurrentUser } = require("../controllers/users");

// Mounted at /api/users, behind auth (routes/index.js).
const router = Router();

router.get("/me", getCurrentUser);

module.exports = router;
