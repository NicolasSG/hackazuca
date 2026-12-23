// Its own throwaway database, set before anything loads the config (see helpers/testDatabase.js).
process.env.DB_URL = "mongodb://127.0.0.1:27017/hackathons-test-hackathons";

const assert = require("node:assert/strict");
const { testWithDatabase } = require("./helpers/testDatabase");
const { startApi } = require("./helpers/api");
const app = require("../app");
const Hackathon = require("../models/hackathon");
const { todayInSaoPaulo } = require("../collector/rules");
const { PUBLIC_HACKATHON_FIELDS } = require("../utils/constants");

const request = startApi(app);

// A day relative to today in São Paulo, as YYYY-MM-DD (Brazil has had no daylight saving
// time since 2019, so a day is always 24 hours).
const day = (offset) => todayInSaoPaulo(new Date(Date.now() + offset * 24 * 60 * 60 * 1000));

const event = (name, status, dates = {}) => ({
  name, link: `https://example.com/${name}`, dedupeKey: name, status, ...dates,
});

let created = false;

async function setup() {
  if (!created) {
    await Hackathon.create([
      event("later-deadline", "approved", {
        registrationEnd: day(10),
        topics: ["ai", "health"],
        summary: "Equipes criam soluções de IA para a saúde.",
        prize: "R$ 10 mil para a equipe vencedora",
        review: { source: "page", recommendation: "approve", reason: "Parecer só para o admin." },
      }),
      event("undated", "approved"),
      event("soon-deadline", "approved", { registrationEnd: day(3), eventStart: day(20) }),
      event("registration-closed", "approved", { registrationEnd: day(-5), eventStart: day(5) }),
      event("ongoing", "approved", { eventStart: day(-2), eventEnd: day(1) }),
      event("ends-today", "approved", { eventEnd: day(0) }),
      event("ended", "approved", { eventEnd: day(-1) }),
      event("started-no-end", "approved", { eventStart: day(-1) }),
      event("ended-long-ago", "approved", { eventStart: day(-32), eventEnd: day(-30) }),
      event("pending-future", "pending", { registrationEnd: day(3) }),
      event("rejected-future", "rejected", { registrationEnd: day(3) }),
    ]);
    created = true;
  }
}

testWithDatabase("anyone can list the hackathons, with no login", [Hackathon], async () => {
  await setup();
  const { status, body } = await request("GET", "/hackathons");
  assert.equal(status, 200);
  assert.ok(Array.isArray(body));
});

testWithDatabase("the list has every approved event: coming soonest first, then undated, then ended", [Hackathon], async () => {
  await setup();
  const { body } = await request("GET", "/hackathons");
  assert.deepEqual(body.map((hackathon) => hackathon.name), [
    "ends-today", // its end is today: still on
    "ongoing", // started two days ago, ends tomorrow
    "soon-deadline", // registration closes in 3 days
    "registration-closed", // registration closed, but it starts in 5 days
    "later-deadline", // registration closes in 10 days
    "undated", // nothing says it is over
    "ended", // ended yesterday (ties with the next one, so by name)
    "started-no-end", // its only date, the start, was yesterday
    "ended-long-ago", // ended a month ago: the most recent ended ones come first
  ]);
});

testWithDatabase("the list shows only the public fields", [Hackathon], async () => {
  await setup();
  const { body } = await request("GET", "/hackathons");
  const allowed = new Set(["_id", ...PUBLIC_HACKATHON_FIELDS.split(" ")]);
  for (const hackathon of body) {
    const extra = Object.keys(hackathon).filter((key) => !allowed.has(key));
    assert.deepEqual(extra, [], `${hackathon.name} has no status, review or other admin field`);
  }
  const described = body.find((hackathon) => hackathon.name === "later-deadline");
  assert.deepEqual(described.topics, ["ai", "health"]);
  assert.equal(described.summary, "Equipes criam soluções de IA para a saúde.");
  assert.equal(described.prize, "R$ 10 mil para a equipe vencedora");
});
