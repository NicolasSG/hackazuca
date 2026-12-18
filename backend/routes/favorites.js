const { Router } = require("express");
const { getFavorites, addFavorite, deleteFavorite } = require("../controllers/favorites");
const { validateFavorite, validateFavoriteId } = require("../middlewares/validation");
const requireDatabase = require("../middlewares/requireDatabase");

// Mounted at /api/favorites, behind auth (routes/index.js).
const router = Router();

router.get("/", requireDatabase, getFavorites);
router.post("/", validateFavorite, requireDatabase, addFavorite);
router.delete("/:favoriteId", validateFavoriteId, requireDatabase, deleteFavorite);

module.exports = router;
