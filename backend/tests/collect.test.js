// The whole collection with fakes: no network, no credits, no database.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const { runCollection } = require("../collector/collect");
const { dryRunStore } = require("../collector/store");

const TODAY = "2026-12-08";
const MODEL_A = "google/gemini-3.8-flash";
const MODEL_B = "google/gemini-3-flash-preview";
const FILLER = " Evento aberto a times de todo o Brasil, com mentorias e premiação.".repeat(4);
const id = () => new mongoose.Types.ObjectId();

const LINKS = {
  path: "https://www.hackthepath.com.br/",
  cosmo: "https://cosmohacks.devpost.com/",
  energisa: "https://www.tribunatop.com/noticia/energisa-ideathon",
  agro: "https://srpvalley.srp.com.br/noticia/hackathon-smart-agro-2027",
  inova: "https://desafios.enap.gov.br/desafios/inova-car/",
};

const PAGES = {
  [LINKS.path]: `<p>Hack The Path 2027: hackathon gratuito para estudantes, 20 e 21 de fevereiro de 2027, em João Pessoa.${FILLER}</p>`,
  [LINKS.energisa]: `<p>Publicado em 26/01/2026. O Ideathon Energisa acontece em 7 de fevereiro, online.${FILLER}</p>`,
  [LINKS.agro]: `<p>Hackathon Smart Agro 2027: inscrições prorrogadas até 31 de janeiro de 2027. Final de 16 a 18 de abril.${FILLER}</p>`,
  [LINKS.inova]: `<p>InovaCAR - Ciclo 1. Desafio de inovação aberta sobre o Cadastro Ambiental Rural.${FILLER}</p>`,
};

const SEARCHES = {
  [MODEL_A]: {
    content: `Here are the events:\n${JSON.stringify([
      {
        name: "Hack The Path 2027", link: LINKS.path, eventStart: "2027-02-20", eventEnd: "2027-02-21", format: "in_person",
      },
      {
        name: "Cosmo Hacks 2026", link: LINKS.cosmo, eventStart: "2026-12-19", format: "online",
      },
      { name: "Ideathon Energisa", link: LINKS.energisa, eventStart: "2027-02-07" }, // wrong year
      { name: "Insecure Hack", link: "http://insecure.example.com/" },
      {
        name: "Hackathon Smart Agro 2027", link: LINKS.agro, registrationEnd: "2027-01-31", eventStart: "2027-04-16",
      },
    ])}`,
    annotations: [{
      type: "url_citation",
      url_citation: { url: LINKS.cosmo, title: "Cosmo Hacks", content: `Cosmo Hacks 2026. Dec 19, 2026 - Jan 18, 2027. Online hackathon for students aged 13+.${FILLER}` },
    }],
  },
  [MODEL_B]: {
    content: JSON.stringify([
      { name: "Hack The Path", link: "https://hackthepath.com.br", eventStart: "2027-02-20" },
      { name: "InovaCAR (Ciclo 1)", link: LINKS.inova },
    ]),
  },
};

const field = (value = null, quote = null) => ({ value, quote });
const REVIEWS = {
  [LINKS.path]: {
    name: field("Hack The Path", "Hack The Path"),
    city: field("João Pessoa", "em João Pessoa"),
    eventStart: field("2027-02-20", "20 e 21 de fevereiro de 2027"),
    eventEnd: field("2027-02-21", "20 e 21 de fevereiro de 2027"),
    prize: field("Há premiação", "com mentorias e premiação"),
    topics: [{ topic: "education", quote: "hackathon gratuito para estudantes" }],
    summary: "Estudantes criam projetos em dois dias de evento.",
    recommendation: "approve",
  },
  [LINKS.cosmo]: {
    format: field("online", "Online hackathon"),
    eligibility: field("estudantes a partir de 13 anos", "students aged 13+"),
    eventStart: field("2026-12-19", "Dec 19, 2026"),
    eventEnd: field("2027-01-18", "Jan 18, 2027"),
    recommendation: "approve",
  },
  [LINKS.energisa]: { eventStart: field("2026-02-07", "acontece em 7 de fevereiro"), recommendation: "reject" },
  [LINKS.agro]: {
    registrationEnd: field("2027-01-31", "inscrições prorrogadas até 31 de janeiro de 2027"),
    eventStart: field("2027-04-16", "Final de 16 a 18 de abril"),
    recommendation: "approve",
  },
  [LINKS.inova]: { name: field("InovaCAR", "InovaCAR - Ciclo 1"), recommendation: "unsure", sameEvent: "yes" },
};

// Turns { fieldName: field(value, quote) } into the reviewer's answer shape.
const toAnswer = ({
  recommendation, sameEvent = "not_asked", topics = [], summary = "", ...fields
}) => ({
  fields: Object.entries(fields).map(([name, { value, quote }]) => ({ field: name, value, quote })),
  topics,
  summary,
  reason: "Parecer de teste.",
  recommendation,
  sameEvent,
});

function fakeChat({ failOn = null } = {}) {
  const calls = [];
  const chat = async (body) => {
    calls.push(body);
    if (body.tools) {
      const { content, annotations = [] } = SEARCHES[body.model];
      return {
        content, annotations, finishReason: "stop", model: body.model, costUsd: 0.02,
      };
    }
    const link = /^link: (.+)$/m.exec(body.messages[1].content)[1];
    if (link === failOn) throw new Error("HTTP 500: provider error");
    return {
      content: JSON.stringify(toAnswer(REVIEWS[link])), finishReason: "stop", model: body.model, costUsd: 0.001,
    };
  };
  chat.calls = calls;
  return chat;
}

function fakeFetch() {
  const calls = [];
  const fetch = async (url) => {
    calls.push(url);
    const page = PAGES[url];
    return page
      ? new Response(`<html><body>${page}</body></html>`, { headers: { "content-type": "text/html" } })
      : new Response("", { status: 404 });
  };
  fetch.calls = calls;
  return fetch;
}

function memoryStore() {
  const store = {
    events: [
      {
        _id: id(), name: "Hackathon Smart Agro 2027", link: LINKS.agro, status: "pending", registrationEnd: "2027-01-10", eventStart: "2027-04-16",
      },
      {
        _id: id(), name: "InovaCAR - Soluções para o Futuro do Cadastro Ambiental Rural", link: LINKS.inova, status: "pending",
      },
    ],
    saved: [],
    seen: [],
    runs: [],
    findAllEvents: async () => store.events.map((event) => ({ ...event })),
    saveNew: async (doc) => {
      const saved = { ...doc, _id: id() };
      store.saved.push(saved);
      return saved;
    },
    markSeen: async (eventId, update) => {
      store.seen.push({ id: eventId, ...update });
    },
    startRun: async (data) => {
      const run = { ...data, _id: id() };
      store.runs.push(run);
      return run;
    },
    finishRun: async (runId, data) => {
      Object.assign(store.runs.find((run) => run._id === runId), data);
    },
  };
  return store;
}

const run = (overrides = {}) => runCollection({
  store: memoryStore(), today: TODAY, maxCostUsd: 0.25, chat: fakeChat(), fetch: fakeFetch(), ...overrides,
});

test("a full collection saves pending and rule-rejected events, never approved ones", async () => {
  const store = memoryStore();
  const chat = fakeChat();
  const fetch = fakeFetch();
  const result = await run({ store, chat, fetch });

  assert.equal(result.status, "finished");
  assert.deepEqual(result.counts, {
    found: 7, invalid: 1, new: 3, duplicates: 2, unsure: 1, verified: 5, rejectedByRule: 1, saved: 3,
  });
  assert.ok(Math.abs(result.costUsd - 0.045) < 1e-9, `cost was ${result.costUsd}`);

  const byName = Object.fromEntries(store.saved.map((doc) => [doc.name, doc]));
  assert.deepEqual(Object.keys(byName).sort(), ["Cosmo Hacks 2026", "Hack The Path", "Ideathon Energisa"]);
  assert.ok(store.saved.every((doc) => doc.status !== "approved"));

  // Confirmed values win over the search answer: the reviewer read 2026, not 2027.
  const energisa = byName["Ideathon Energisa"];
  assert.equal(energisa.eventStart, "2026-02-07");
  assert.equal(energisa.status, "rejected");
  assert.equal(energisa.rejectedBy, "rule");
  assert.equal(energisa.rejectionReason, "O evento já aconteceu (07/02/2026).");

  const cosmo = byName["Cosmo Hacks 2026"];
  assert.equal(cosmo.status, "pending");
  assert.equal(cosmo.review.source, "search_excerpt");
  assert.equal(cosmo.eligibility, "estudantes a partir de 13 anos");
  assert.equal(cosmo.foundByModel, MODEL_A);
  assert.equal(cosmo.foundInRun, store.runs[0]._id);
  assert.equal(cosmo.summary, null);

  // Topics, prize and summary come only from the reviewer.
  const path = byName["Hack The Path"];
  assert.deepEqual(path.topics, ["education"]);
  assert.equal(path.prize, "Há premiação");
  assert.equal(path.summary, "Estudantes criam projetos em dois dias de evento.");
});

test("devpost pages are never downloaded", async () => {
  const fetch = fakeFetch();
  await run({ fetch });
  assert.ok(fetch.calls.length > 0);
  assert.ok(fetch.calls.every((url) => !new URL(url).hostname.endsWith("devpost.com")), fetch.calls.join(", "));
});

test("repeated events update the stored ones instead of creating new records", async () => {
  const store = memoryStore();
  await run({ store });
  const [agro, inova] = store.events;
  const hackThePath = store.saved.find((doc) => doc.name === "Hack The Path");

  // Extended deadline: a suggestion with the quote, the stored date is not changed.
  const agroUpdate = store.seen.find((update) => update.id === agro._id);
  assert.deepEqual(
    agroUpdate.suggestedChanges.map(({ field: name, currentValue, suggestedValue }) => ({ name, currentValue, suggestedValue })),
    [{ name: "registrationEnd", currentValue: "2027-01-10", suggestedValue: "2027-01-31" }],
  );
  assert.equal(agroUpdate.suggestedChanges[0].quote, "inscrições prorrogadas até 31 de janeiro de 2027");

  // The second model found Hack The Path again: same record, no AI call.
  assert.ok(store.seen.some((update) => update.id === hackThePath._id));
  // "InovaCAR (Ciclo 1)" was unsure; the reviewer said it is the same event.
  assert.ok(store.seen.some((update) => update.id === inova._id));
});

test("the cost limit stops before the next paid call and keeps the run record", async () => {
  const store = memoryStore();
  const chat = fakeChat();
  const result = await run({ store, chat, maxCostUsd: 0.015 });

  assert.equal(result.status, "stopped_cost_limit");
  assert.equal(chat.calls.length, 1); // only the first search
  assert.equal(store.saved.length, 0);
  assert.ok(result.items.every((item) => item.action === "skipped (cost limit)"));
  assert.equal(store.runs[0].status, "stopped_cost_limit");
});

test("one failing event is recorded and the others go on", async () => {
  const store = memoryStore();
  const result = await run({ store, chat: fakeChat({ failOn: LINKS.energisa }) });

  assert.equal(result.status, "finished");
  assert.equal(store.saved.length, 2);
  assert.deepEqual(result.failures, [{ step: "process", message: "HTTP 500: provider error", link: LINKS.energisa }]);
});

test("a saved search replaces the search step: same events, only verification is paid", async () => {
  const dryRun = await run({ store: dryRunStore(memoryStore()), dryRun: true });
  const savedSearch = { name: "search-test.json", ...JSON.parse(JSON.stringify(dryRun.search)) };

  const store = memoryStore();
  const chat = fakeChat();
  const result = await run({ store, chat, savedSearch });

  assert.equal(chat.calls.filter((body) => body.tools).length, 0, "no search call");
  assert.equal(result.counts.found, 6); // the invalid item was already dropped by the dry run
  assert.equal(result.counts.saved, dryRun.counts.saved);
  assert.deepEqual(store.saved.map((doc) => doc.name).sort(), ["Cosmo Hacks 2026", "Hack The Path", "Ideathon Energisa"]);
  assert.equal(store.saved.find((doc) => doc.name === "Cosmo Hacks 2026").review.source, "search_excerpt");
  assert.equal(store.saved.find((doc) => doc.name === "Cosmo Hacks 2026").foundByModel, MODEL_A);
  assert.ok(Math.abs(result.costUsd - 0.005) < 1e-9, `cost was ${result.costUsd}`);
  assert.equal(result.reusedSearch, "search-test.json");
  assert.equal(store.runs[0].reusedSearch, "search-test.json");
  assert.deepEqual(store.runs[0].searchModels, []);
});

test("a saved search is validated again before any link is fetched", async () => {
  const fetch = fakeFetch();
  const savedSearch = {
    name: "edited.json",
    candidates: [
      { name: "Local", link: "https://127.0.0.1/admin", foundByModel: MODEL_A },
      { name: "Plain http", link: "http://insecure.example.com/" },
      "not an object",
      { name: "Hack The Path 2027", link: LINKS.path, eventStart: "2027-02-20" },
    ],
    excerpts: [{ url: 42 }, null],
  };
  const result = await run({ fetch, savedSearch });

  assert.deepEqual([result.counts.found, result.counts.invalid], [4, 3]);
  assert.deepEqual(fetch.calls, [LINKS.path]);
  assert.equal(result.status, "finished");
});

test("a dry run writes nothing but validates what it would save", async () => {
  const base = memoryStore();
  const result = await run({ store: dryRunStore(base), dryRun: true });

  assert.equal(result.dryRun, true);
  assert.equal(result.counts.saved, 3); // would save
  assert.deepEqual([base.saved, base.seen, base.runs], [[], [], []]);
});
