// One collection, step by step: search, validate, compare, read the source, verify, save.
// The database, the AI calls and the page downloads come in as parameters, so the whole flow
// runs with fakes in the tests and with a write-nothing store in a dry run.
// Candidates are handled one at a time on purpose: easy to follow, and the cost limit is
// checked before every paid call.

const { SEARCH_MODELS, VERIFY_MODEL } = require("./config");
const { searchWithModel, validateCandidates } = require("./search");
const { findMatch, linksToAdd, buildDedupeKey } = require("./duplicates");
const { readSource } = require("./page");
const { verifyEvent } = require("./verify");
const { closedReason } = require("./rules");

const DATE_FIELDS = ["registrationStart", "registrationEnd", "eventStart", "eventEnd"];
const EVENT_FIELDS = ["name", "link", "organizer", "format", "city", "state", "eligibility", ...DATE_FIELDS];

const pick = (object, keys) => Object.fromEntries(keys.map((key) => [key, object[key] ?? null]));

class CostLimitReached extends Error {}

async function verifyCandidate(candidate, possibleDuplicate, ctx) {
  ctx.ensureBudget();
  const source = await readSource(candidate, { excerpts: ctx.excerpts, fetch: ctx.fetch });
  const verification = await verifyEvent(
    {
      candidate, source, today: ctx.today, possibleDuplicate,
    },
    { chat: ctx.chat },
  );
  ctx.costUsd += verification.costUsd;
  if (source.source !== "none") ctx.counts.verified += 1;
  return verification;
}

// Adds the new links (and suggestions) to a known event, in memory and in the database.
async function markSeen(known, candidate, suggestedChanges, ctx) {
  const links = linksToAdd(known, candidate);
  Object.assign(known, {
    alternateLinks: [...(known.alternateLinks ?? []), ...links],
    suggestedChanges: [...(known.suggestedChanges ?? []), ...suggestedChanges],
  });
  if (known._id) await ctx.store.markSeen(known._id, { links, suggestedChanges });
}

// A repeated event whose dates in the search differ from the stored ones (an extended deadline,
// for example) is read again. Only dates the reviewer confirmed in the source become
// suggestions; the stored values change only when the admin accepts them.
async function suggestDateChanges(candidate, stored, ctx) {
  const differs = DATE_FIELDS.some((field) => candidate[field] && candidate[field] !== stored[field]);
  const worthChecking = stored._id && !ctx.createdThisRun.has(stored) && stored.rejectedBy !== "admin";
  if (!differs || !worthChecking) return [];

  const { confirmedValues, review } = await verifyCandidate(candidate, null, ctx);
  const alreadySuggested = (field, value) => (stored.suggestedChanges ?? [])
    .some((change) => change.field === field && change.suggestedValue === value);

  return DATE_FIELDS
    .filter((field) => confirmedValues[field]
      && confirmedValues[field] !== stored[field]
      && !alreadySuggested(field, confirmedValues[field]))
    .map((field) => ({
      field,
      currentValue: stored[field] ?? null,
      suggestedValue: confirmedValues[field],
      quote: review.evidence.find((item) => item.field === field)?.quote ?? null,
      foundAt: new Date(),
    }));
}

function buildDocument(candidate, verification, possibleDuplicate, ctx) {
  // Values confirmed in the source win over the search answer; the rest stays as the search
  // wrote it, and the admin sees in the review which ones were confirmed. Topics and the prize
  // come only from the reviewer, and only when confirmed.
  const values = { ...pick(candidate, EVENT_FIELDS), ...verification.confirmedValues, link: candidate.link };
  const closed = closedReason(verification.confirmedValues, ctx.today);
  return {
    ...values,
    summary: verification.summary ?? null,
    alternateLinks: [],
    status: closed ? "rejected" : "pending", // never "approved": only the admin approves
    rejectedBy: closed ? "rule" : null,
    rejectionReason: closed,
    review: verification.review,
    possibleDuplicateOf: possibleDuplicate?._id ?? null,
    dedupeKey: buildDedupeKey(values),
    foundByModel: candidate.foundByModel,
    foundInRun: ctx.runId,
    lastSeenAt: new Date(),
  };
}

async function processCandidate(candidate, ctx) {
  const { verdict, match } = findMatch(candidate, ctx.known);
  const item = {
    name: candidate.name, link: candidate.link, verdict, matchName: match?.name ?? null,
  };

  if (verdict === "duplicate") {
    ctx.counts.duplicates += 1;
    const suggestions = await suggestDateChanges(candidate, match, ctx);
    await markSeen(match, candidate, suggestions, ctx);
    const action = suggestions.length > 0
      ? `repeated; suggested ${suggestions.map((change) => `${change.field} ${change.suggestedValue}`).join(", ")}`
      : "repeated; last seen updated";
    return { ...item, action };
  }

  ctx.counts[verdict] += 1; // "new" or "unsure"
  const possibleDuplicate = verdict === "unsure" ? match : null;
  const verification = await verifyCandidate(candidate, possibleDuplicate, ctx);
  const { recommendation, reason, source } = verification.review;
  Object.assign(item, { recommendation, reason, source });

  if (possibleDuplicate && verification.sameEvent === true) {
    await markSeen(possibleDuplicate, candidate, [], ctx);
    return { ...item, action: "same event as a known one (reviewer AI); links added" };
  }

  const doc = buildDocument(candidate, verification, possibleDuplicate, ctx);
  let saved;
  try {
    saved = await ctx.store.saveNew(doc);
  } catch (err) {
    // The unique dedupeKey caught an event the comparison did not: nothing is saved twice.
    if (err.code !== 11000) throw err;
    return { ...item, action: "already stored (same dedupeKey)" };
  }

  ctx.known.push(saved);
  ctx.createdThisRun.add(saved);
  ctx.counts.saved += 1;
  if (doc.status === "rejected") ctx.counts.rejectedByRule += 1;
  return {
    ...item,
    action: doc.status === "rejected" ? `saved as rejected: ${doc.rejectionReason}` : "saved as pending",
  };
}

async function searchAll(ctx) {
  const candidates = [];
  let searchesDone = 0;
  for (const model of SEARCH_MODELS) {
    if (ctx.overBudget()) {
      // Candidates already found are kept and listed as skipped, not lost.
      ctx.stoppedByCost = true;
      break;
    }
    ctx.log(`Searching with ${model}...`);
    try {
      const result = await searchWithModel(model, ctx.today, { chat: ctx.chat });
      ctx.costUsd += result.costUsd;
      ctx.counts.found += result.found;
      ctx.counts.invalid += result.invalid;
      ctx.excerpts.push(...result.excerpts);
      candidates.push(...result.candidates.map((candidate) => ({ ...candidate, foundByModel: model })));
      searchesDone += 1;
      if (result.problem) ctx.failures.push({ step: "search", message: `${model}: ${result.problem}`, link: null });
      ctx.log(`  ${result.found} items (${result.invalid} invalid), ${result.excerpts.length} excerpts, US$ ${result.costUsd.toFixed(4)}`);
    } catch (err) {
      ctx.failures.push({ step: "search", message: `${model}: ${err.message}`, link: null });
      ctx.log(`  failed: ${err.message}`);
    }
  }
  return { candidates, searchesDone };
}

// A search saved by an earlier run (logs/search-*.json) instead of a new one: the real run then
// handles exactly the events its dry run showed, and pays only for the verification.
// The file is local, but its links will be fetched, so every candidate is validated again.
function useSavedSearch(saved, ctx) {
  const items = Array.isArray(saved.candidates) ? saved.candidates : [];
  const candidates = [];
  for (const item of items) {
    const { candidates: [valid] } = validateCandidates([item]);
    if (valid) candidates.push({ ...valid, foundByModel: typeof item?.foundByModel === "string" ? item.foundByModel : null });
    else ctx.counts.invalid += 1;
  }
  ctx.counts.found = items.length;
  const excerpts = Array.isArray(saved.excerpts) ? saved.excerpts : [];
  ctx.excerpts.push(...excerpts.filter((excerpt) => typeof excerpt?.url === "string" && typeof excerpt?.content === "string"));
  ctx.log(`Using the saved search ${saved.name}: ${candidates.length} candidates, ${ctx.excerpts.length} excerpts, no search cost`);
  return { candidates, searchesDone: items.length > 0 ? 1 : 0 };
}

async function processAll(candidates, ctx) {
  const items = [];
  for (const [index, candidate] of candidates.entries()) {
    if (ctx.stoppedByCost) {
      items.push({ name: candidate.name, link: candidate.link, action: "skipped (cost limit)" });
    } else {
      ctx.log(`[${index + 1}/${candidates.length}] ${candidate.name}`);
      try {
        items.push(await processCandidate(candidate, ctx));
      } catch (err) {
        if (err instanceof CostLimitReached) {
          ctx.stoppedByCost = true;
          items.push({ name: candidate.name, link: candidate.link, action: "skipped (cost limit)" });
        } else {
          // One broken event does not stop the others.
          ctx.failures.push({ step: "process", message: err.message, link: candidate.link });
          items.push({ name: candidate.name, link: candidate.link, action: `failed: ${err.message}` });
        }
      }
    }
  }
  return items;
}

// Returns { runId, status, dryRun, costUsd, maxCostUsd, counts, failures, items, search }.
// savedSearch: { name, candidates, excerpts } from an earlier run's log; skips the search step.
async function runCollection({
  store, today, maxCostUsd, dryRun = false, savedSearch = null, chat, fetch, log = () => {},
}) {
  const ctx = {
    store,
    today,
    chat,
    fetch,
    log,
    costUsd: 0,
    stoppedByCost: false,
    counts: {
      found: 0, invalid: 0, new: 0, duplicates: 0, unsure: 0, verified: 0, rejectedByRule: 0, saved: 0,
    },
    failures: [],
    excerpts: [],
    known: [],
    createdThisRun: new Set(),
    // Checked before every paid call, so the total can pass the limit by one call at most.
    overBudget() {
      return this.costUsd >= maxCostUsd;
    },
    ensureBudget() {
      if (this.overBudget()) throw new CostLimitReached();
    },
  };

  const run = await store.startRun({
    startedAt: new Date(),
    status: "running",
    dryRun,
    searchModels: savedSearch ? [] : SEARCH_MODELS,
    reusedSearch: savedSearch?.name ?? null,
    verifyModel: VERIFY_MODEL,
  });
  ctx.runId = run._id;

  try {
    const { candidates, searchesDone } = savedSearch ? useSavedSearch(savedSearch, ctx) : await searchAll(ctx);
    ctx.known = await store.findAllEvents();
    const items = await processAll(candidates, ctx);

    let status = "finished";
    if (ctx.stoppedByCost) status = "stopped_cost_limit";
    else if (searchesDone === 0) status = "failed";

    await store.finishRun(run._id, {
      finishedAt: new Date(), status, costUsd: ctx.costUsd, counts: ctx.counts, failures: ctx.failures,
    });
    return {
      runId: run._id,
      status,
      dryRun,
      costUsd: ctx.costUsd,
      maxCostUsd,
      counts: ctx.counts,
      failures: ctx.failures,
      items,
      reusedSearch: savedSearch?.name ?? null,
      search: { candidates, excerpts: ctx.excerpts }, // saved to logs/ by index.js
    };
  } catch (err) {
    // Unexpected error (database down, a bug): close the run record before giving up.
    ctx.failures.push({ step: "run", message: err.message, link: null });
    await store.finishRun(run._id, {
      finishedAt: new Date(), status: "failed", costUsd: ctx.costUsd, counts: ctx.counts, failures: ctx.failures,
    }).catch(() => {});
    throw err;
  }
}

module.exports = { runCollection };
