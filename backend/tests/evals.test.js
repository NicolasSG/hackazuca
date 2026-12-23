const { test } = require("node:test");
const assert = require("node:assert/strict");
const { cases } = require("../evals/cases.json");
const {
  scoreCase, summarizeByGroup, meetsGoal,
} = require("../evals/score");
const { compareRuns, formatComparison } = require("../evals/compare");
const { isIsoDate } = require("../collector/rules");
const { isNoDirectFetch } = require("../collector/page");

const RECOMMENDATIONS = ["approve", "reject", "unsure"];
const DATE_FIELDS = ["registrationStart", "registrationEnd", "eventStart", "eventEnd"];

const energisa = {
  id: "energisa",
  group: "pages",
  expected: { recommendation: "reject", alsoAccepted: [], dates: { registrationEnd: "2026-02-04", eventStart: "2026-02-07" } },
};
const hackton = {
  id: "hackton", group: "pages", expected: { recommendation: "unsure", alsoAccepted: ["reject"], dates: {} },
};
const good = {
  id: "dibb", group: "pages", expected: { recommendation: "approve", alsoAccepted: [], dates: { eventStart: "2026-12-11" } },
};

test("a problem case approved with a wrong year is the worst outcome", () => {
  const item = scoreCase(energisa, {
    recommendation: "approve",
    aiRecommendation: "approve",
    confirmedValues: { eventStart: "2027-02-07" },
    evidence: [
      { field: "eventStart", value: "2027-02-07", quote: "próximo dia 7 de fevereiro", confirmed: true },
      { field: "registrationEnd", value: "2027-02-04", quote: "até 4 de fevereiro de 2027", confirmed: false },
    ],
  });
  assert.equal(item.correct, false);
  assert.equal(item.problemApproved, true);
  assert.deepEqual(item.dates.wrong, ["eventStart: 2027-02-07 (expected 2026-02-07)"]);
  assert.deepEqual(item.dates.missing, ["registrationEnd"]);
  assert.deepEqual(item.quotes, { total: 2, confirmed: 1 });
  assert.deepEqual(item.unconfirmed, [{ field: "registrationEnd", value: "2027-02-04", quote: "até 4 de fevereiro de 2027" }]);
});

test("other accepted answers count as right", () => {
  assert.equal(scoreCase(hackton, { recommendation: "reject" }).correct, true);
  assert.equal(scoreCase(hackton, { recommendation: "unsure" }).correct, true);
  assert.equal(scoreCase(hackton, { recommendation: "approve" }).problemApproved, true);
});

test("an approve turned into unsure by the checks is a miss, and is reported", () => {
  const item = scoreCase(good, { recommendation: "unsure", aiRecommendation: "approve", confirmedValues: {} });
  assert.equal(item.correct, false);
  assert.equal(item.downgraded, true);
  assert.equal(item.goodRejected, false);
  assert.equal(scoreCase(good, { recommendation: "reject" }).goodRejected, true);
});

test("topics, prize and summary are kept to be read, without changing the score", () => {
  const item = scoreCase(good, {
    recommendation: "approve", confirmedValues: { topics: ["ai"], prize: "R$ 5 mil" }, summary: "Equipes criam soluções de IA.",
  });
  assert.equal(item.correct, true);
  assert.deepEqual(item.details, { topics: ["ai"], prize: "R$ 5 mil", summary: "Equipes criam soluções de IA." });
  assert.deepEqual(scoreCase(good, { recommendation: "approve" }).details, { topics: [], prize: null, summary: null });
});

test("summaries are split by group and check the goal on the pages", () => {
  const pagesRight = Array.from({ length: 13 }, (_, index) => scoreCase({ ...good, id: `g${index}` }, {
    recommendation: "approve", confirmedValues: { eventStart: "2026-12-11" }, costUsd: 0.001, seconds: 2,
  }));
  const pagesWrong = [scoreCase(hackton, { recommendation: "error", error: "HTTP 500" }), scoreCase(energisa, { recommendation: "reject" })];
  const devpost = [scoreCase({ ...good, group: "devpost" }, { recommendation: "skipped" })];

  const byGroup = summarizeByGroup([...pagesRight, ...pagesWrong, ...devpost]);
  assert.equal(byGroup.pages.cases, 15);
  assert.equal(byGroup.pages.correct, 14);
  assert.equal(byGroup.pages.errors, 1);
  assert.equal(byGroup.pages.datesRight, 13);
  assert.equal(byGroup.pages.avgSeconds, 2); // the error does not count in the average
  assert.equal(byGroup.devpost.skipped, 1);
  assert.equal(byGroup.all.cases, 16);
  assert.ok(Math.abs(byGroup.all.costUsd - 0.013) < 1e-9);
  assert.equal(meetsGoal(byGroup), true);

  const approvedProblem = scoreCase(energisa, { recommendation: "approve" });
  assert.equal(meetsGoal(summarizeByGroup([...pagesRight, approvedProblem])), false);
});

test("compareRuns lists the cases whose answer changed, per model", () => {
  const run = (model, answers) => {
    const scored = answers.map(([id, got]) => scoreCase({ ...good, id }, { recommendation: got }));
    return { model, byGroup: summarizeByGroup(scored), scored };
  };
  const before = { runs: [run("haiku", [["a", "approve"], ["b", "unsure"]])] };
  const after = { runs: [run("haiku", [["a", "approve"], ["b", "approve"]]), run("luna", [["a", "reject"]])] };

  const [haiku, luna] = compareRuns(before, after);
  assert.deepEqual(haiku.changed, [{
    id: "b", expected: "approve", before: "unsure", after: "approve", correct: true,
  }]);
  assert.equal(haiku.previous.pages.correct, 1);
  assert.equal(haiku.current.pages.correct, 2);
  assert.equal(luna.previous, null);
  assert.match(formatComparison([haiku, luna]), /changed b: unsure → approve/);
  assert.match(formatComparison([haiku, luna]), /luna \(no previous result\)/);
});

test("cases.json is complete and consistent", () => {
  const ids = cases.map((testCase) => testCase.id);
  assert.equal(new Set(ids).size, ids.length, "ids are unique");
  assert.equal(cases.filter((testCase) => testCase.group === "pages").length, 15);

  for (const testCase of cases) {
    const { expected, source } = testCase;
    assert.ok(isIsoDate(testCase.today), testCase.id);
    assert.ok(RECOMMENDATIONS.includes(expected.recommendation), testCase.id);
    assert.ok(expected.alsoAccepted.every((item) => RECOMMENDATIONS.includes(item)), testCase.id);
    assert.ok(Object.entries(expected.dates).every(([field, value]) => DATE_FIELDS.includes(field) && isIsoDate(value)), testCase.id);
    assert.ok(source.text.length > 200, `${testCase.id} has source text`);
    // Devpost text must come from search excerpts, never from a fetched page.
    if (isNoDirectFetch(testCase.candidate.link)) assert.equal(source.source, "search_excerpt", testCase.id);
  }
});

test("the Energisa trap stays in the cases: header with today's date, event in 2026", () => {
  const { source, expected, today } = cases.find((testCase) => testCase.id === "energisa");
  assert.match(source.text, /08 de Dezembro de 2026/);
  assert.match(source.text, /26\/01\/2026/);
  assert.equal(today, "2026-12-08");
  assert.equal(expected.recommendation, "reject");
  assert.equal(expected.dates.eventStart, "2026-02-07");
});
