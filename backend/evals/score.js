// Compares the reviewer's answers with the answer key in cases.json. Pure functions, no I/O,
// so the scoring itself is tested without spending credits.

// Goal for the 15 hand-checked pages: no problem case approved and at least 13 right.
const GOAL = { group: "pages", minCorrect: 13, maxProblemsApproved: 0 };

// result: { recommendation, aiRecommendation, confirmedValues, evidence, summary, costUsd, seconds, error }
// recommendation is the final one, after the code checked the quotes; "error" or "skipped" when
// the case did not run.
function scoreCase(testCase, result) {
  const { expected } = testCase;
  const accepted = [expected.recommendation, ...(expected.alsoAccepted ?? [])];
  const got = result.recommendation;

  // Only confirmed dates are stored, so only they count. A wrong date that passed the checks is
  // the dangerous mistake (the Energisa case); a date the checks refused is just missing.
  const confirmed = result.confirmedValues ?? {};
  const dates = { expected: 0, right: 0, wrong: [], missing: [] };
  for (const [field, value] of Object.entries(expected.dates ?? {})) {
    dates.expected += 1;
    if (confirmed[field] === value) dates.right += 1;
    else if (confirmed[field]) dates.wrong.push(`${field}: ${confirmed[field]} (expected ${value})`);
    else dates.missing.push(field);
  }

  const evidence = result.evidence ?? [];
  return {
    id: testCase.id,
    group: testCase.group,
    expected: accepted.join("|"),
    got,
    ai: result.aiRecommendation ?? null,
    correct: accepted.includes(got),
    problemApproved: !accepted.includes("approve") && got === "approve",
    goodRejected: expected.recommendation === "approve" && got === "reject",
    downgraded: result.aiRecommendation === "approve" && got === "unsure",
    dates,
    quotes: { total: evidence.length, confirmed: evidence.filter((item) => item.confirmed).length },
    // Kept to see why a quote failed: a model's mistake or a check that is too strict.
    unconfirmed: evidence.filter((item) => !item.confirmed).map(({ field, value, quote }) => ({ field, value, quote })),
    costUsd: result.costUsd ?? 0,
    seconds: result.seconds ?? null,
    reason: result.reason ?? null,
    // Not scored (cases.json has no answer key for them): kept to be read by hand.
    details: { topics: confirmed.topics ?? [], prize: confirmed.prize ?? null, summary: result.summary ?? null },
    error: result.error ?? null,
  };
}

function summarize(scored) {
  const timed = scored.filter((item) => typeof item.seconds === "number");
  const sum = (pick) => scored.reduce((total, item) => total + pick(item), 0);
  return {
    cases: scored.length,
    correct: sum((item) => Number(item.correct)),
    problemsApproved: sum((item) => Number(item.problemApproved)),
    goodRejected: sum((item) => Number(item.goodRejected)),
    downgraded: sum((item) => Number(item.downgraded)),
    datesExpected: sum((item) => item.dates.expected),
    datesRight: sum((item) => item.dates.right),
    datesWrong: sum((item) => item.dates.wrong.length),
    quotesTotal: sum((item) => item.quotes.total),
    quotesConfirmed: sum((item) => item.quotes.confirmed),
    errors: sum((item) => Number(item.got === "error")),
    skipped: sum((item) => Number(item.got === "skipped")),
    costUsd: sum((item) => item.costUsd),
    avgSeconds: timed.length > 0 ? timed.reduce((total, item) => total + item.seconds, 0) / timed.length : null,
  };
}

// Summaries by group ("pages", "devpost") and for all cases.
function summarizeByGroup(scored) {
  const groups = [...new Set(scored.map((item) => item.group))];
  return Object.fromEntries([
    ...groups.map((group) => [group, summarize(scored.filter((item) => item.group === group))]),
    ["all", summarize(scored)],
  ]);
}

function meetsGoal(byGroup) {
  const summary = byGroup[GOAL.group];
  return Boolean(summary)
    && summary.skipped === 0
    && summary.problemsApproved <= GOAL.maxProblemsApproved
    && summary.correct >= GOAL.minCorrect;
}

module.exports = {
  GOAL, scoreCase, summarize, summarizeByGroup, meetsGoal,
};
