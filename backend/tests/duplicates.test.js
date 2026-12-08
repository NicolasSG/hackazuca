const { test } = require("node:test");
const assert = require("node:assert/strict");
const {
  nameTokens, normalizeLink, classifyPair, findMatch, linksToAdd, buildDedupeKey,
} = require("../collector/duplicates");
const { candidates } = require("./fixtures/search-2026-12-03.json");

const sorted = (set) => [...set].sort();

test("nameTokens drops accents, generic words, years and edition numbers", () => {
  assert.deepEqual(sorted(nameTokens("5ª Edição do Hackathon Ibracon (2027)")), ["ibracon"]);
  assert.deepEqual(sorted(nameTokens("Hackathon Smart Agro – ExpoLondrina 2027")), ["agro", "expolondrina", "smart"]);
  assert.deepEqual(sorted(nameTokens("Hacka Água 2027")), ["agua", "hacka"]);
  assert.deepEqual(sorted(nameTokens("Hackathon 2027")), []);
});

test("normalizeLink ignores www, query string, trailing slash and case", () => {
  assert.equal(normalizeLink("https://www.ibracon.com.br/hackathon/"), "ibracon.com.br/hackathon");
  assert.equal(normalizeLink("https://luma.com/ht2m9x4x?locale=pt-BR"), "luma.com/ht2m9x4x");
  assert.equal(
    normalizeLink("https://www.hackquest.io/hackathons/Arbitrum-Open-House-Sao-Paulo-Online-Buildathon"),
    "hackquest.io/hackathons/arbitrum-open-house-sao-paulo-online-buildathon",
  );
  assert.equal(normalizeLink("not a url"), null);
});

// Every pair of rows from the 2026-12-03 test. Rows with the same "event" are the same real event.
test("2026-12-03 search: no different events merged, no repeated event missed", () => {
  const counts = {};
  for (let i = 0; i < candidates.length; i += 1) {
    for (let j = i + 1; j < candidates.length; j += 1) {
      const a = candidates[i];
      const b = candidates[j];
      const same = a.event === b.event;
      const { verdict } = classifyPair(a, b);
      const pair = `${a.name} ~ ${b.name}`;

      if (verdict === "duplicate") assert.ok(same, `merged different events: ${pair}`);
      if (same) assert.notEqual(verdict, "new", `missed a repeated event: ${pair}`);

      const key = `${verdict}/${same ? "same" : "different"}`;
      counts[key] = (counts[key] ?? 0) + 1;
    }
  }
  // 11 repeated pairs: 8 caught as duplicates, 3 left to the reviewer AI. One false alarm (PabloCTF).
  assert.deepEqual(counts, {
    "duplicate/same": 8,
    "unsure/same": 3,
    "unsure/different": 1,
    "new/different": 394,
  });
});

test("same link with unrelated names and no dates is unsure, not duplicate", () => {
  const { verdict } = classifyPair(
    { name: "InovaCAR (Ciclo 1)", link: "https://desafios.enap.gov.br/desafios/inova-car/" },
    { name: "InovaCAR - Soluções para o Futuro do Cadastro Ambiental Rural", link: "https://desafios.enap.gov.br/desafios/inova-car" },
  );
  assert.equal(verdict, "unsure");
});

test("a listing page with two events on close dates is not a duplicate", () => {
  const { verdict } = classifyPair(
    { name: "Capture the Flag Recife", link: "https://submitly.com.br/eventos", eventStart: "2027-02-06" },
    { name: "Maratona de Dados", link: "https://submitly.com.br/eventos", eventStart: "2027-02-07" },
  );
  assert.equal(verdict, "unsure");
});

test("next year's edition is new", () => {
  const stored = { name: "Hackathon Smart Agro 2027", link: "https://srpvalley.srp.com.br/noticia/hackathon-smart-agro-2027", eventStart: "2027-04-16" };
  const withDates = { name: "Hackathon Smart Agro 2028", link: "https://srpvalley.srp.com.br/noticia/hackathon-smart-agro-2028", eventStart: "2028-04-14" };
  const withoutDates = { name: "Hackathon Smart Agro 2028", link: "https://srpvalley.srp.com.br/" };
  assert.equal(classifyPair(withDates, stored).verdict, "new");
  assert.equal(classifyPair(withoutDates, stored).verdict, "new");
});

test("the registration deadline is compared when the event start is missing", () => {
  const stored = { name: "Hack The Path", link: "https://www.hackthepath.com.br/", eventStart: "2027-02-20", registrationEnd: "2027-02-10" };
  const candidate = { name: "Hack The Path", link: "https://hackthepath.com.br", eventStart: null, registrationEnd: "2027-02-11" };
  assert.equal(classifyPair(candidate, stored).verdict, "duplicate");
});

test("findMatch prefers a duplicate over an unsure match and also checks alternateLinks", () => {
  const unsureMatch = { name: "AICD Global Hackathon 2027: App + Agent", link: "https://aicommunitydays.ai/hackathon", eventStart: "2027-01-16" };
  const duplicateMatch = {
    name: "Etapa Brasil do AICD", // name not similar enough: only the alternate link matches
    link: "https://example.org/aicd",
    alternateLinks: ["https://aicommunitydays.ai/hackathon/brazil"],
    eventStart: "2027-02-08",
  };
  const candidate = { name: "AICD Global Hackathon 2027: Brazil Round (App + Agent)", link: "https://aicommunitydays.ai/hackathon/brazil", eventStart: "2027-02-08" };

  const result = findMatch(candidate, [unsureMatch, duplicateMatch]);
  assert.equal(result.verdict, "duplicate");
  assert.equal(result.match, duplicateMatch);

  assert.deepEqual(findMatch(candidate, []), { verdict: "new", match: null, reason: "no similar event" });
});

test("linksToAdd returns only links the stored event does not have", () => {
  const stored = { link: "https://earnkit.com/programs/arbitrum-open-house-sao-paulo", alternateLinks: [] };
  const candidate = { link: "https://www.hackquest.io/hackathons/Arbitrum-Open-House-Sao-Paulo-Online-Buildathon" };
  assert.deepEqual(linksToAdd(stored, candidate), [candidate.link]);
  assert.deepEqual(linksToAdd(stored, { link: "https://www.earnkit.com/programs/arbitrum-open-house-sao-paulo/" }), []);
});

test("buildDedupeKey ignores word order, accents and generic words, and changes with the year", () => {
  const link = "https://srpvalley.srp.com.br/noticia/hackathon-smart-agro-2027";
  const a = buildDedupeKey({ name: "Hackathon Smart Agro 2027 (ExpoLondrina)", link, eventStart: "2027-04-16" });
  const b = buildDedupeKey({ name: "Hackathon Smart Agro – ExpoLondrina 2027", link: `${link}/`, eventStart: "2027-04-16" });
  assert.equal(a, "srpvalley.srp.com.br/noticia/hackathon-smart-agro-2027|agro-expolondrina-smart|2027");
  assert.equal(a, b);
  assert.notEqual(buildDedupeKey({ name: "Hackathon Smart Agro (ExpoLondrina)", link, eventStart: "2028-04-14" }), a);
  assert.match(buildDedupeKey({ name: "Hack The Path", link: "https://www.hackthepath.com.br/" }), /\|undated$/);
});
