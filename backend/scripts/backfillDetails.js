// Fills in topics, summary and prize for events saved before the reviewer AI asked for them.
// Two steps, so what Nicolas reads is exactly what gets written:
//
//   npm run backfill -- --from-search=logs/search-....json [--max-cost=0.05]
//     Reads each event's source again (its page, or the excerpts in that saved search for
//     domains that are never fetched, such as Devpost) and asks the reviewer AI: this spends
//     credits. Writes NOTHING to the database; saves a plan to logs/ and prints it.
//
//   npm run backfill -- --apply=logs/backfill-....json
//     Writes that plan. No AI call, no cost.
//
// Only topics, summary, prize and their evidence change. Status, dates, the recommendation and
// every other field stay as they are: a new reading is advice for these three fields only.
const fs = require("node:fs/promises");
const path = require("node:path");
const { parseArgs } = require("node:util");
const dotenv = require("dotenv");

// Only from the command line (the OpenRouter key and DB_URL), and before the config is loaded.
// The tests require this file without it, so no real key is ever near them.
if (require.main === module) dotenv.config({ path: path.join(__dirname, "..", ".env"), quiet: true });

const mongoose = require("mongoose");
const Hackathon = require("../models/hackathon");
const { connectDatabase } = require("../utils/database");
const { readSource } = require("../collector/page");
const { verifyEvent } = require("../collector/verify");
const { todayInSaoPaulo } = require("../collector/rules");

const DEFAULT_MAX_COST_USD = 0.05;
const LOGS_DIR = path.join(__dirname, "..", "logs");
const USAGE = "Usage: npm run backfill -- --from-search=logs/search-....json [--max-cost=0.05]\n"
  + "   or: npm run backfill -- --apply=logs/backfill-....json";

// The evidence this script adds; the reviewer's other evidence is not used.
const NEW_EVIDENCE_FIELDS = ["topic", "prize"];

// Events saved before the change have no summary field at all (newer ones have null or a
// text), so this finds exactly them, and once they are filled nothing is left to do.
// Rejected events are never shown on the site, so no credits are spent on them.
const MISSING_DETAILS = { summary: { $exists: false }, status: { $in: ["pending", "approved"] } };

function planUpdate(event, verification) {
  const { confirmedValues, summary, review } = verification;
  return {
    id: String(event._id),
    name: event.name,
    link: event.link,
    source: review.source,
    // Both only for comparison in the printout; neither is written.
    storedRecommendation: event.review?.recommendation ?? null,
    aiRecommendation: verification.aiRecommendation,
    topics: confirmedValues.topics ?? [],
    summary: summary ?? null,
    prize: confirmedValues.prize ?? null,
    // Confirmed and unconfirmed alike, as in a collection: the admin sees what was left out.
    evidence: review.evidence.filter((item) => NEW_EVIDENCE_FIELDS.includes(item.field)),
  };
}

// events: lean documents with name, link, alternateLinks and review.recommendation.
// excerpts: the saved search's { url, title, content } list. Returns { today, costUsd, updates,
// skipped }. The cost limit is checked before every event, so it can pass by one call at most.
async function buildPlan({
  events, excerpts, today, maxCostUsd, chat, fetch, log = () => {},
}) {
  const updates = [];
  const skipped = [];
  let costUsd = 0;
  for (const [index, event] of events.entries()) {
    const item = { id: String(event._id), name: event.name, link: event.link };
    if (costUsd >= maxCostUsd) {
      skipped.push({ ...item, reason: "cost limit" });
    } else {
      log(`[${index + 1}/${events.length}] ${event.name}`);
      try {
        const candidate = { name: event.name, link: event.link, alternateLinks: event.alternateLinks ?? [] };
        const source = await readSource(candidate, { excerpts, fetch });
        const verification = await verifyEvent({ candidate, source, today }, { chat });
        costUsd += verification.costUsd;
        if (verification.aiRecommendation === null) {
          // Nothing to read, or no valid answer: the event stays as it is and can be tried again.
          skipped.push({ ...item, reason: verification.review.reason });
        } else {
          updates.push(planUpdate(event, verification));
        }
      } catch (err) {
        skipped.push({ ...item, reason: err.message });
      }
    }
  }
  return {
    today, costUsd, updates, skipped,
  };
}

// Writes a plan made by buildPlan. An event that got a summary in the meantime (from the admin
// or an earlier --apply), or is no longer pending or approved, is left alone.
async function applyPlan(plan, model = Hackathon) {
  const results = [];
  for (const update of plan.updates ?? []) {
    const evidence = (update.evidence ?? []).filter((item) => NEW_EVIDENCE_FIELDS.includes(item?.field));
    try {
      const { matchedCount } = await model.updateOne(
        { _id: update.id, ...MISSING_DETAILS },
        {
          $set: { topics: update.topics ?? [], summary: update.summary ?? null, prize: update.prize ?? null },
          $push: { "review.evidence": { $each: evidence } },
        },
        { runValidators: true },
      );
      results.push({ name: update.name, written: matchedCount === 1, error: null });
    } catch (err) {
      results.push({ name: update.name, written: false, error: err.message });
    }
  }
  return results;
}

function printPlan(plan) {
  for (const update of plan.updates) {
    console.log(`\n[${update.source}] ${update.name}\n    ${update.link}`);
    console.log(`    topics:  ${update.topics.join(", ") || "-"}`);
    console.log(`    prize:   ${update.prize ?? "-"}`);
    console.log(`    summary: ${update.summary ?? "-"}`);
    const unconfirmed = update.evidence.filter((item) => !item.confirmed).map((item) => `${item.field} "${item.value}"`);
    if (unconfirmed.length > 0) console.log(`    not confirmed in the source, left out: ${unconfirmed.join(", ")}`);
    if (update.aiRecommendation !== update.storedRecommendation) {
      console.log(`    note: the reviewer now says ${update.aiRecommendation} (stored: ${update.storedRecommendation}; not changed)`);
    }
  }
  plan.skipped.forEach((item) => console.log(`\n[skipped] ${item.name}\n    ${item.link}\n    ${item.reason}`));
  console.log(`\n${plan.updates.length} to fill in, ${plan.skipped.length} skipped. Cost: US$ ${plan.costUsd.toFixed(4)}`);
}

async function makePlan(fromSearch, maxCostUsd) {
  const search = JSON.parse(await fs.readFile(fromSearch, "utf8"));
  const excerpts = (Array.isArray(search.excerpts) ? search.excerpts : [])
    .filter((excerpt) => typeof excerpt?.url === "string" && typeof excerpt?.content === "string");
  const events = await Hackathon.find(MISSING_DETAILS, "name link alternateLinks review.recommendation").lean();
  console.log(`${events.length} events to fill in, ${excerpts.length} saved excerpts, limit US$ ${maxCostUsd.toFixed(2)}`);
  if (events.length === 0) return;

  const plan = await buildPlan({
    events, excerpts, today: todayInSaoPaulo(), maxCostUsd, log: console.log,
  });
  printPlan(plan);

  // logs/ is ignored by git: the plan holds quotes copied from third-party pages.
  const file = path.join(LOGS_DIR, `backfill-${new Date().toISOString().replace(/[:.]/g, "-")}.json`);
  await fs.mkdir(LOGS_DIR, { recursive: true });
  await fs.writeFile(file, JSON.stringify({ madeAt: new Date().toISOString(), fromSearch: path.basename(fromSearch), ...plan }, null, 2));
  const relative = path.relative(path.join(__dirname, ".."), file).replace(/\\/g, "/");
  console.log(`\nNothing was written to the database. To write this plan:\n  npm run backfill -- --apply=${relative}`);
}

async function writePlan(file) {
  const plan = JSON.parse(await fs.readFile(file, "utf8"));
  const results = await applyPlan(plan);
  results.forEach(({ name, written, error }) => {
    let outcome = "skipped: already filled in, or no longer pending or approved";
    if (written) outcome = "filled in";
    if (error) outcome = `failed: ${error}`;
    console.log(`${name}: ${outcome}`);
  });
  console.log(`\n${results.filter((result) => result.written).length} of ${results.length} events filled in.`);
  if (results.some((result) => result.error)) process.exitCode = 1;
}

function readOptions(args) {
  const { values } = parseArgs({
    args,
    options: {
      "from-search": { type: "string" },
      apply: { type: "string" },
      "max-cost": { type: "string" },
    },
  });
  const fromSearch = values["from-search"] ?? null;
  const apply = values.apply ?? null;
  if (Boolean(fromSearch) === Boolean(apply)) throw new Error(USAGE);
  const maxCostUsd = Number(values["max-cost"] ?? DEFAULT_MAX_COST_USD);
  if (!(maxCostUsd > 0)) throw new Error("--max-cost must be a positive number of US dollars");
  return { fromSearch, apply, maxCostUsd };
}

async function main() {
  const { fromSearch, apply, maxCostUsd } = readOptions(process.argv.slice(2));
  await connectDatabase();
  // Host and database name only: DB_URL itself holds the password on Atlas.
  const { host, name } = mongoose.connection;
  console.log(`Database "${name}" on ${host}`);
  if (apply) await writePlan(apply);
  else await makePlan(fromSearch, maxCostUsd);
}

if (require.main === module) {
  main()
    .catch((err) => {
      console.error(err.message);
      process.exitCode = 1;
    })
    .finally(() => mongoose.disconnect());
}

module.exports = { buildPlan, applyPlan, readOptions };
