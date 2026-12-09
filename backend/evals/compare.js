// Compares two eval result files, by default the two latest in evals/results.
// Free: reads files only. Usage: npm run eval:compare [-- older.json newer.json]

const fs = require("node:fs");
const path = require("node:path");

const RESULTS_DIR = path.join(__dirname, "results");

// For each model of the newer run: its summary before and after, and the cases whose answer
// changed. A model missing from the older run has previous: null.
function compareRuns(before, after) {
  return after.runs.map((run) => {
    const old = before.runs.find((item) => item.model === run.model) ?? null;
    const oldById = new Map((old?.scored ?? []).map((item) => [item.id, item]));
    const changed = run.scored
      .filter((item) => oldById.has(item.id) && oldById.get(item.id).got !== item.got)
      .map((item) => ({
        id: item.id, expected: item.expected, before: oldById.get(item.id).got, after: item.got, correct: item.correct,
      }));
    return {
      model: run.model, previous: old?.byGroup ?? null, current: run.byGroup, changed,
    };
  });
}

const fromTo = (previous, current, pick) => (previous ? `${pick(previous)} → ${pick(current)}` : `${pick(current)}`);

function formatComparison(comparison) {
  const lines = [];
  for (const { model, previous, current, changed } of comparison) {
    lines.push(`\n${model}${previous ? "" : " (no previous result)"}`);
    for (const group of Object.keys(current).filter((name) => name !== "all")) {
      const was = previous?.[group];
      lines.push(`  ${group}: right ${fromTo(was, current[group], (s) => `${s.correct}/${s.cases}`)}`
        + ` | problems approved ${fromTo(was, current[group], (s) => s.problemsApproved)}`
        + ` | wrong dates ${fromTo(was, current[group], (s) => s.datesWrong)}`);
    }
    lines.push(`  cost US$ ${fromTo(previous?.all, current.all, (s) => s.costUsd.toFixed(4))}`);
    changed.forEach((item) => lines.push(`  changed ${item.id}: ${item.before} → ${item.after} (expected ${item.expected})${item.correct ? "" : " MISS"}`));
  }
  return lines.join("\n");
}

function main() {
  let files = process.argv.slice(2);
  if (files.length === 0) {
    files = fs.readdirSync(RESULTS_DIR).filter((name) => name.endsWith(".json")).sort().slice(-2)
      .map((name) => path.join(RESULTS_DIR, name));
  }
  if (files.length !== 2) throw new Error("need two result files (or at least two in evals/results)");

  const [before, after] = files.map((file) => JSON.parse(fs.readFileSync(file, "utf8")));
  console.log(`Before: ${path.basename(files[0])}\nAfter:  ${path.basename(files[1])}`);
  console.log(formatComparison(compareRuns(before, after)));
}

if (require.main === module) {
  try {
    main();
  } catch (err) {
    console.error(`Compare failed: ${err.message}`);
    process.exitCode = 1;
  }
}

module.exports = { compareRuns, formatComparison };
