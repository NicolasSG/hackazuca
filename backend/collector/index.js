// Command line entry: npm run collect [-- --dry-run] [-- --max-cost=0.10] [-- --from-search=logs/search-....json]
// --dry-run calls the AIs (and spends credits) but writes nothing to the database.
// --from-search reuses the search saved by an earlier run (usually the dry run just shown), so
// the real run saves the same events and pays only for the verification.

const fs = require("node:fs/promises");
const path = require("node:path");
const { parseArgs } = require("node:util");
const mongoose = require("mongoose");
const Hackathon = require("../models/hackathon");
const { MAX_COST_USD, DEFAULT_DB_URL } = require("./config");
const { runCollection } = require("./collect");
const { mongoStore, dryRunStore } = require("./store");
const { todayInSaoPaulo } = require("./rules");

function readOptions() {
  const { values } = parseArgs({
    options: {
      "dry-run": { type: "boolean", default: false },
      "max-cost": { type: "string" },
      "from-search": { type: "string" },
    },
  });
  const maxCostUsd = Number(values["max-cost"] ?? process.env.MAX_COST_USD ?? MAX_COST_USD);
  if (!(maxCostUsd > 0)) throw new Error("--max-cost must be a positive number of US dollars");
  return { dryRun: values["dry-run"], maxCostUsd, fromSearch: values["from-search"] ?? null };
}

async function readSavedSearch(file) {
  const data = JSON.parse(await fs.readFile(file, "utf8"));
  if (!Array.isArray(data.candidates) || data.candidates.length === 0) {
    throw new Error(`${file} has no search candidates`);
  }
  console.log(`Reusing the search in ${file} (made ${data.searchedAt ?? "at an unknown time"})`);
  return { name: path.basename(file), candidates: data.candidates, excerpts: data.excerpts ?? [] };
}

function printSummary(result) {
  const { counts } = result;
  console.log(`\n=== Collection ${result.status}${result.dryRun ? " (DRY RUN: nothing was written)" : ""} ===`);
  console.log(`Cost: US$ ${result.costUsd.toFixed(4)} of US$ ${result.maxCostUsd.toFixed(2)}`);
  if (result.reusedSearch) console.log(`Search reused from ${result.reusedSearch} (no search cost)`);
  console.log(
    `Found ${counts.found} | invalid ${counts.invalid} | new ${counts.new} | repeated ${counts.duplicates}`
    + ` | unsure ${counts.unsure} | read by AI ${counts.verified} | rejected by rule ${counts.rejectedByRule}`
    + ` | ${result.dryRun ? "would save" : "saved"} ${counts.saved}`,
  );

  for (const item of result.items) {
    const tags = [item.verdict, item.recommendation, item.source].filter(Boolean).join("/");
    console.log(`\n[${tags || "-"}] ${item.name}\n    ${item.link}\n    ${item.action}`);
    if (item.matchName) console.log(`    similar to: ${item.matchName}`);
    if (item.reason) console.log(`    ${item.reason}`);
  }

  if (result.failures.length > 0) {
    console.log("\nFailures:");
    result.failures.forEach((failure) => console.log(`  [${failure.step}] ${failure.message}${failure.link ? ` (${failure.link})` : ""}`));
  }
}

// Keeps what the search returned (candidates and page excerpts) for building eval cases and for
// comparing runs. logs/ is ignored by git: excerpts are copies of third-party pages.
async function saveSearch(result) {
  const dir = path.join(__dirname, "..", "logs");
  const file = path.join(dir, `search-${new Date().toISOString().replace(/[:.]/g, "-")}.json`);
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(file, JSON.stringify({
    dryRun: result.dryRun, searchedAt: new Date().toISOString(), ...result.search,
  }, null, 2));
  // Relative to backend/, ready for --from-search.
  console.log(`\nSearch results saved to ${path.relative(process.cwd(), file).replace(/\\/g, "/")}`);
}

async function main() {
  const { fromSearch, ...options } = readOptions();
  const savedSearch = fromSearch ? await readSavedSearch(fromSearch) : null;
  await mongoose.connect(process.env.DB_URL ?? DEFAULT_DB_URL, { serverSelectionTimeoutMS: 5000 });
  try {
    let store;
    if (options.dryRun) {
      store = dryRunStore();
    } else {
      await Hackathon.init(); // make sure the unique dedupeKey index exists before inserting
      store = mongoStore();
    }
    const result = await runCollection({
      store, today: todayInSaoPaulo(), ...options, savedSearch, log: console.log,
    });
    printSummary(result);
    // A reused search is already in logs/.
    if (!savedSearch && result.search.candidates.length > 0) await saveSearch(result);
    if (result.status === "failed") process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((err) => {
  console.error(`Collection failed: ${err.message}`);
  process.exitCode = 1;
});
