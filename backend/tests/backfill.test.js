// Its own throwaway database, set before anything loads the config (see helpers/testDatabase.js).
process.env.DB_URL = "mongodb://127.0.0.1:27017/hackathons-test-backfill";

// The backfill with fakes: no network, no credits. applyPlan uses the test database.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const { testWithDatabase } = require("./helpers/testDatabase");
const Hackathon = require("../models/hackathon");
const { buildPlan, applyPlan, readOptions } = require("../scripts/backfillDetails");

const TODAY = "2026-12-23";
const FILLER = " Evento aberto a times de todo o Brasil, com mentorias e banca de avaliação.".repeat(4);

const LINKS = {
  page: "https://example.com/hack-agro",
  devpost: "https://agrohack.devpost.com/",
  gone: "https://example.com/gone",
};

const PAGE_TEXT = `<p>Hack Agro 2027: soluções para o agronegócio. Prêmio de R$ 5 mil para a equipe vencedora.${FILLER}</p>`;
const EXCERPTS = [{
  url: "https://agrohack.devpost.com/rules",
  title: "AgroHack rules",
  content: `AgroHack 2027. Build tools for farmers. Prizes: US$ 3,000 in cash.${FILLER}`,
}];

const ANSWERS = {
  [LINKS.page]: {
    fields: [
      { field: "name", value: "Hack Agro 2027", quote: "Hack Agro 2027" },
      { field: "prize", value: "R$ 5 mil para a equipe vencedora", quote: "Prêmio de R$ 5 mil para a equipe vencedora" },
    ],
    topics: [
      { topic: "agribusiness", quote: "soluções para o agronegócio" },
      { topic: "ai", quote: "inteligência artificial no campo" }, // not in the page
    ],
    summary: "  Equipes criam soluções para o agronegócio.  ",
    reason: "Parecer de teste.",
    recommendation: "reject", // differs from the stored one, and must not be written
    sameEvent: "not_asked",
  },
  [LINKS.devpost]: {
    fields: [{ field: "prize", value: "US$ 3.000 em dinheiro", quote: "Prizes: US$ 3,000 in cash." }],
    topics: [{ topic: "agribusiness", quote: "Build tools for farmers" }],
    summary: "Os participantes criam ferramentas para agricultores.",
    reason: "Parecer de teste.",
    recommendation: "approve",
    sameEvent: "not_asked",
  },
};

const storedEvent = (name, link) => ({
  _id: new mongoose.Types.ObjectId(), name, link, alternateLinks: [], review: { recommendation: "approve" },
});
const EVENTS = [
  storedEvent("Hack Agro 2027", LINKS.page),
  storedEvent("AgroHack 2027", LINKS.devpost),
  storedEvent("Gone Hack", LINKS.gone),
];

function fakeChat({ content = null, failOn = null } = {}) {
  const calls = [];
  const chat = async (body) => {
    calls.push(body);
    const link = /^link: (.+)$/m.exec(body.messages[1].content)[1];
    if (link === failOn) throw new Error("HTTP 500: provider error");
    return {
      content: content ?? JSON.stringify(ANSWERS[link]), finishReason: "stop", model: body.model, costUsd: 0.001,
    };
  };
  chat.calls = calls;
  return chat;
}

function fakeFetch() {
  const calls = [];
  const fetch = async (url) => {
    calls.push(url);
    return url === LINKS.page
      ? new Response(`<html><body>${PAGE_TEXT}</body></html>`, { headers: { "content-type": "text/html" } })
      : new Response("", { status: 404 });
  };
  fetch.calls = calls;
  return fetch;
}

const plan = (overrides = {}) => buildPlan({
  events: EVENTS, excerpts: EXCERPTS, today: TODAY, maxCostUsd: 0.05, chat: fakeChat(), fetch: fakeFetch(), ...overrides,
});

test("buildPlan reads each source again and plans only topics, summary and prize", async () => {
  const chat = fakeChat();
  const fetch = fakeFetch();
  const result = await plan({ chat, fetch });

  assert.equal(chat.calls.length, 2, "no AI call for the event with nothing to read");
  assert.ok(Math.abs(result.costUsd - 0.002) < 1e-9, `cost was ${result.costUsd}`);
  assert.ok(fetch.calls.every((url) => !url.includes("devpost.com")), "Devpost is never fetched");

  const [page, devpost] = result.updates;
  assert.deepEqual(Object.keys(page).sort(), [
    "aiRecommendation", "evidence", "id", "link", "name", "prize", "source", "storedRecommendation", "summary", "topics",
  ]);
  assert.equal(page.id, String(EVENTS[0]._id));
  assert.equal(page.source, "page");
  assert.deepEqual(page.topics, ["agribusiness"], "a topic whose quote is not in the source is left out");
  assert.equal(page.prize, "R$ 5 mil para a equipe vencedora");
  assert.equal(page.summary, "Equipes criam soluções para o agronegócio.");
  assert.deepEqual(page.evidence.map((item) => [item.field, item.value, item.confirmed]), [
    ["prize", "R$ 5 mil para a equipe vencedora", true],
    ["topic", "agribusiness", true],
    ["topic", "ai", false],
  ], "only the new fields' evidence, the unconfirmed one included");
  assert.equal(page.aiRecommendation, "reject");
  assert.equal(page.storedRecommendation, "approve");

  assert.equal(devpost.source, "search_excerpt");
  assert.deepEqual(devpost.topics, ["agribusiness"]);
  assert.equal(devpost.prize, "US$ 3.000 em dinheiro");

  assert.equal(result.skipped.length, 1);
  assert.equal(result.skipped[0].name, "Gone Hack");
  assert.match(result.skipped[0].reason, /^Fonte não lida/);
});

test("buildPlan stops at the cost limit and lists the rest as skipped", async () => {
  const chat = fakeChat();
  const result = await plan({ chat, maxCostUsd: 0.001 });
  assert.equal(chat.calls.length, 1);
  assert.equal(result.updates.length, 1);
  assert.deepEqual(result.skipped.map((item) => [item.name, item.reason]), [
    ["AgroHack 2027", "cost limit"],
    ["Gone Hack", "cost limit"],
  ]);
});

test("an invalid answer or a failed call leaves the event out of the plan", async () => {
  const invalid = await plan({ chat: fakeChat({ content: "not json" }) });
  assert.equal(invalid.updates.length, 0);
  assert.match(invalid.skipped[0].reason, /resposta válida/);
  assert.ok(Math.abs(invalid.costUsd - 0.002) < 1e-9, "a paid but invalid answer is still counted");

  const failed = await plan({ chat: fakeChat({ failOn: LINKS.page }) });
  assert.deepEqual(failed.updates.map((update) => update.name), ["AgroHack 2027"]);
  assert.equal(failed.skipped[0].reason, "HTTP 500: provider error");
});

test("readOptions needs exactly one of --from-search and --apply", () => {
  assert.throws(() => readOptions([]), /Usage/);
  assert.throws(() => readOptions(["--from-search=a.json", "--apply=b.json"]), /Usage/);
  assert.throws(() => readOptions(["--from-search=a.json", "--max-cost=0"]), /positive/);
  assert.deepEqual(readOptions(["--apply=b.json"]), { fromSearch: null, apply: "b.json", maxCostUsd: 0.05 });
  assert.equal(readOptions(["--from-search=a.json", "--max-cost=0.02"]).maxCostUsd, 0.02);
});

// Saved like the events from before the change: no topics, summary or prize field at all.
async function insertOldEvent(name, extra = {}) {
  const { insertedId } = await Hackathon.collection.insertOne({
    name,
    link: `https://example.com/${name}`,
    dedupeKey: name,
    status: "pending",
    eventStart: "2027-03-01",
    review: {
      source: "page",
      recommendation: "approve",
      reason: "Parecer original.",
      evidence: [{ field: "name", value: name, quote: name, confirmed: true }],
    },
    ...extra,
  });
  return String(insertedId);
}

const update = (id, overrides = {}) => ({
  id,
  name: "x",
  topics: ["agribusiness"],
  summary: "Equipes criam soluções para o agronegócio.",
  prize: "R$ 5 mil",
  evidence: [
    { field: "topic", value: "agribusiness", quote: "agronegócio", confirmed: true },
    { field: "prize", value: "R$ 5 mil", quote: "R$ 5 mil", confirmed: true },
    { field: "eventStart", value: "2030-01-01", quote: "1 de janeiro", confirmed: true }, // not one of the new fields
  ],
  status: "approved", // anything else in the file is not written
  aiRecommendation: "reject",
  ...overrides,
});

testWithDatabase("applyPlan writes only topics, summary, prize and their evidence, and only once", [Hackathon], async () => {
  const oldId = await insertOldEvent("old-event");
  const filledId = await insertOldEvent("filled-by-admin", { summary: "Texto do admin." });
  const rejectedId = await insertOldEvent("rejected-event", { status: "rejected", rejectedBy: "admin" });
  const updates = [update(oldId), update(filledId), update(rejectedId)];

  const results = await applyPlan({ updates });
  assert.deepEqual(results.map((result) => result.written), [true, false, false]);

  const old = await Hackathon.findById(oldId).lean();
  assert.deepEqual(old.topics, ["agribusiness"]);
  assert.equal(old.summary, "Equipes criam soluções para o agronegócio.");
  assert.equal(old.prize, "R$ 5 mil");
  assert.deepEqual(old.review.evidence.map((item) => item.field), ["name", "topic", "prize"]);
  assert.equal(old.status, "pending");
  assert.equal(old.eventStart, "2027-03-01");
  assert.equal(old.review.recommendation, "approve");
  assert.equal(old.review.reason, "Parecer original.");

  const filled = await Hackathon.findById(filledId).lean();
  assert.equal(filled.summary, "Texto do admin.", "an existing summary is never overwritten");
  assert.equal(filled.topics, undefined);
  const rejected = await Hackathon.findById(rejectedId).lean();
  assert.equal(rejected.summary, undefined, "rejected events are not filled in");

  const again = await applyPlan({ updates });
  assert.deepEqual(again.map((result) => result.written), [false, false, false]);
  assert.equal((await Hackathon.findById(oldId).lean()).review.evidence.length, 3, "no evidence added twice");
});

testWithDatabase("applyPlan refuses a topic outside the list and goes on with the next event", [Hackathon], async () => {
  const badId = await insertOldEvent("bad-topic");
  const goodId = await insertOldEvent("good-topic");
  const results = await applyPlan({ updates: [update(badId, { topics: ["space"] }), update(goodId)] });

  assert.equal(results[0].written, false);
  assert.match(results[0].error, /space/);
  assert.equal(results[1].written, true);
  assert.equal((await Hackathon.findById(badId).lean()).summary, undefined);
});
