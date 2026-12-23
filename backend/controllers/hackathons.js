const Hackathon = require("../models/hackathon");
const { todayInSaoPaulo } = require("../collector/rules");
const { PUBLIC_HACKATHON_FIELDS } = require("../utils/constants");

// Dates are YYYY-MM-DD strings, so comparing them as text compares the days.

// The next date that matters to someone deciding to join: the registration deadline while it
// is open, then the start, then the end. Null when none of them is today or later.
function nextDate(hackathon, today) {
  return [hackathon.registrationEnd, hackathon.eventStart, hackathon.eventEnd]
    .find((date) => date && date >= today) ?? null;
}

// The last date we know: the end, or else the start, or else the registration deadline.
const lastDate = (hackathon) => hackathon.eventEnd ?? hackathon.eventStart ?? hackathon.registrationEnd ?? null;

// Coming and ongoing events first, by their next date; then events with no date at all, since
// nothing says they are over; then ended ones, the most recent first. Name breaks ties.
function compareHackathons(a, b, today) {
  const group = (hackathon) => {
    if (nextDate(hackathon, today)) return 0;
    return lastDate(hackathon) ? 2 : 1;
  };
  const byGroup = group(a) - group(b);
  if (byGroup !== 0) return byGroup;
  let byDate = 0;
  if (group(a) === 0) byDate = nextDate(a, today).localeCompare(nextDate(b, today));
  if (group(a) === 2) byDate = lastDate(b).localeCompare(lastDate(a));
  return byDate || a.name.localeCompare(b.name, "pt-BR");
}

// GET /api/hackathons (public). Every approved event with only the fields anyone may see,
// ended ones included: the site shows them as finished.
async function getHackathons(req, res, next) {
  try {
    const today = todayInSaoPaulo();
    const hackathons = await Hackathon.find({ status: "approved" })
      .select(PUBLIC_HACKATHON_FIELDS)
      .lean();
    hackathons.sort((a, b) => compareHackathons(a, b, today));
    res.send(hackathons);
  } catch (err) {
    next(err);
  }
}

module.exports = { getHackathons };
