// Runs the reviewer (AI 2) on the saved cases with one or more models and compares the answers
// with the answer key. SPENDS OpenRouter credits: about US$ 0.001 to 0.003 per case and model.
// Usage: npm run eval [-- --models=a,b] [-- --only=energisa,dibb] [-- --max-cost=0.30]

const fs = require("node:fs/promises");
const path = require("node:path");
const { parseArgs } = require("node:util");
const { verifyEvent } = require("../collector/verify");
const { cases: ALL_CASES } = require("./cases.json");
const {
  GOAL, scoreCase, summarizeByGroup, meetsGoal,
} = require("./score");

const DEFAULT_MODELS = ["anthropic/claude-haiku-5.5", "openai/gpt-6-luna", "deepseek/deepseek-v4.1-flash"];
const DEFAULT_MAX_COST_USD = 0.3;

const list = (value) => (value ? value.split(",").map((item) => item.trim()).filter(Boolean) : null);

function readOptions() {
  const { values } = parseArgs({
    options: {
      models: { type: "string" },
      only: { type: "string" },
      "max-cost": { type: "string" },
    },
  });
  const maxCostUsd = Number(values["max-cost"] ?? DEFAULT_MAX_COST_USD);
  if (!(maxCostUsd > 0)) throw new Error("--max-cost must be a positive number of US dollars");

  const only = list(values.only);
  const cases = only ? ALL_CASES.filter((testCase) => only.includes(testCase.id)) : ALL_CASES;
  if (cases.length === 0) throw new Error(`no case matches --only=${values.only}`);
  return { models: list(values.models) ?? DEFAULT_MODELS, cases, maxCostUsd };
}

// Models run side by side and share one budget, so a run can pass the limit by about one call
// per model. Closures keep the total private: no caller changes it directly.
function createBudget(maxCostUsd) {
  let spentUsd = 0;
  return {
    add: (costUsd) => { spentUsd += costUsd ?? 0; },
    isSpent: () => spentUsd >= maxCostUsd,
    spentUsd: () => spentUsd,
  };
}

// One model, one case at a time.
async function runModel(model, cases, budget) {
  const scored = [];
  for (const testCase of cases) {
    let result;
    if (budget.isSpent()) {
      result = { recommendation: "skipped" };
    } else {
      const started = Date.now();
      try {
        const out = await verifyEvent(
          { candidate: testCase.candidate, source: testCase.source, today: testCase.today },
          { model },
        );
        budget.add(out.costUsd);
        result = {
          recommendation: out.review.recommendation,
          aiRecommendation: out.aiRecommendation,
          confirmedValues: out.confirmedValues,
          evidence: out.review.evidence,
          reason: out.review.reason,
          summary: out.summary,
          costUsd: out.costUsd,
          seconds: (Date.now() - started) / 1000,
        };
      } catch (err) {
        result = { recommendation: "error", error: err.message };
      }
    }
    const item = scoreCase(testCase, result);
    scored.push(item);
    console.log(`${model} ${item.id}: ${item.got}${item.correct ? "" : ` (expected ${item.expected})`}`);
  }
  return scored;
}

const percent = (part, total) => (total > 0 ? `${Math.round((100 * part) / total)}%` : "-");

function printReport(runs) {
  console.log("\n=== Results ===");
  for (const { model, byGroup } of runs) {
    const { pages, devpost, all } = byGroup;
    console.log(`\n${model}: goal ${meetsGoal(byGroup) ? "MET" : "NOT MET"}`
      + ` (${GOAL.group}: ≥${GOAL.minCorrect} right, ${GOAL.maxProblemsApproved} problems approved)`);
    if (pages) {
      console.log(`  pages:   ${pages.correct}/${pages.cases} right | problems approved ${pages.problemsApproved}`
        + ` | good events rejected ${pages.goodRejected} | dates ${pages.datesRight}/${pages.datesExpected}, wrong ${pages.datesWrong}`);
    }
    if (devpost) {
      console.log(`  devpost: ${devpost.correct}/${devpost.cases} right | problems approved ${devpost.problemsApproved}`
        + ` | dates ${devpost.datesRight}/${devpost.datesExpected}, wrong ${devpost.datesWrong}`);
    }
    console.log(`  quotes confirmed ${percent(all.quotesConfirmed, all.quotesTotal)} | approve turned into unsure by the checks ${all.downgraded}`
      + ` | errors ${all.errors} | skipped ${all.skipped}`
      + ` | US$ ${all.costUsd.toFixed(4)} | ${all.avgSeconds?.toFixed(1) ?? "-"} s per case`);
  }

  console.log("\n=== Misses ===");
  for (const { model, scored } of runs) {
    for (const item of scored) {
      const problems = [
        item.correct ? null : `expected ${item.expected}, got ${item.got}${item.ai && item.ai !== item.got ? ` (AI said ${item.ai})` : ""}`,
        item.dates.wrong.length > 0 ? `wrong dates: ${item.dates.wrong.join("; ")}` : null,
      ].filter(Boolean);
      if (problems.length > 0) {
        console.log(`\n[${model}] ${item.id}: ${problems.join(" | ")}`);
        if (item.reason || item.error) console.log(`    ${item.reason ?? item.error}`);
      }
    }
  }
}

async function saveResults(options, runs) {
  const dir = path.join(__dirname, "results");
  const file = path.join(dir, `${new Date().toISOString().replace(/[:.]/g, "-")}.json`);
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(file, `${JSON.stringify({
    ranAt: new Date().toISOString(),
    maxCostUsd: options.maxCostUsd,
    caseIds: options.cases.map((testCase) => testCase.id),
    runs,
  }, null, 2)}\n`);
  console.log(`\nResults saved to ${path.relative(process.cwd(), file)}`);
}

async function main() {
  const options = readOptions();
  const budget = createBudget(options.maxCostUsd);
  console.log(`${options.cases.length} cases x ${options.models.length} models, limit US$ ${options.maxCostUsd.toFixed(2)}\n`);

  const runs = await Promise.all(options.models.map(async (model) => {
    const scored = await runModel(model, options.cases, budget);
    return { model, byGroup: summarizeByGroup(scored), scored };
  }));

  printReport(runs);
  await saveResults(options, runs);
  console.log(`Total cost: US$ ${budget.spentUsd().toFixed(4)}`);
}

main().catch((err) => {
  console.error(`Eval failed: ${err.message}`);
  process.exitCode = 1;
});
