const Hackathon = require("../models/hackathon");
const { todayInSaoPaulo } = require("../collector/rules");
const { PUBLIC_HACKATHON_FIELDS } = require("../utils/constants");

// Events that have not ended. The last date we know decides: the end, or else the start, or
// else the registration deadline. An event with no date at all stays, since nothing says it is
// over. Dates are YYYY-MM-DD strings, so comparing them as text compares the days.
function notEnded(today) {
  return {
    $or: [
      { eventEnd: { $gte: today } },
      { eventEnd: null, eventStart: { $gte: today } },
      { eventEnd: null, eventStart: null, registrationEnd: { $gte: today } },
      { eventEnd: null, eventStart: null, registrationEnd: null },
    ],
  };
}

// The next date that matters to someone deciding to join: the registration deadline while it
// is open, then the start, then the end. Events with none of them in the future go last.
function nextDate(hackathon, today) {
  return [hackathon.registrationEnd, hackathon.eventStart, hackathon.eventEnd]
    .find((date) => date && date >= today) ?? "9999-12-31";
}

// GET /api/hackathons (public). Approved events that have not ended, soonest first, with only
// the fields anyone may see.
async function getHackathons(req, res, next) {
  try {
    const today = todayInSaoPaulo();
    const hackathons = await Hackathon.find({ status: "approved", ...notEnded(today) })
      .select(PUBLIC_HACKATHON_FIELDS)
      .lean();
    hackathons.sort((a, b) => nextDate(a, today).localeCompare(nextDate(b, today))
      || a.name.localeCompare(b.name, "pt-BR"));
    res.send(hackathons);
  } catch (err) {
    next(err);
  }
}

module.exports = { getHackathons };
