const Favorite = require("../models/favorite");
const Hackathon = require("../models/hackathon");
const { ConflictError, ForbiddenError, NotFoundError } = require("../errors");
const { STATUS, MESSAGES, PUBLIC_HACKATHON_FIELDS } = require("../utils/constants");

// Brings the event's public fields into each favorite. `match` leaves out a hackathon that is no
// longer approved (the admin may reject it later): its favorite comes back with hackathon null.
const withHackathon = {
  path: "hackathon",
  select: PUBLIC_HACKATHON_FIELDS,
  match: { status: "approved" },
};

// GET /api/favorites: only the logged-in user's favorites, newest first. Two saved in the same
// millisecond are ordered by _id, which MongoDB generates in increasing order.
async function getFavorites(req, res, next) {
  try {
    const favorites = await Favorite.find({ owner: req.user._id })
      .sort({ createdAt: -1, _id: -1 })
      .populate(withHackathon);
    res.send(favorites.filter((favorite) => favorite.hackathon !== null));
  } catch (err) {
    next(err);
  }
}

// POST /api/favorites with { hackathonId }. Only approved hackathons can be saved. A pending or
// rejected one gets the same 404 as one that does not exist, so its id reveals nothing.
async function addFavorite(req, res, next) {
  try {
    const { hackathonId } = req.body;
    const approved = await Hackathon.exists({ _id: hackathonId, status: "approved" });
    if (!approved) throw new NotFoundError(MESSAGES.HACKATHON_NOT_FOUND);

    const favorite = await Favorite.create({ owner: req.user._id, hackathon: hackathonId });
    await favorite.populate(withHackathon);
    res.status(STATUS.CREATED).send(favorite);
  } catch (err) {
    // The unique index on (owner, hackathon) refused a second copy.
    next(err.code === 11000 ? new ConflictError(MESSAGES.FAVORITE_EXISTS) : err);
  }
}

// DELETE /api/favorites/:favoriteId. 404 if it does not exist, 403 if it is another user's.
async function deleteFavorite(req, res, next) {
  try {
    const favorite = await Favorite.findById(req.params.favoriteId)
      .orFail(new NotFoundError(MESSAGES.FAVORITE_NOT_FOUND));
    if (!favorite.owner.equals(req.user._id)) throw new ForbiddenError(MESSAGES.FAVORITE_FORBIDDEN);

    await favorite.deleteOne();
    res.send({ message: MESSAGES.FAVORITE_DELETED });
  } catch (err) {
    next(err);
  }
}

module.exports = { getFavorites, addFavorite, deleteFavorite };
