// Duplicate detection. Pure functions: no database, no network.
// The collector compares each candidate with every stored event (any status) and with the
// candidates already accepted in the same run. There are three verdicts:
//   "duplicate": the same event. Skip the reviewer AI, only refresh lastSeenAt and alternateLinks.
//   "unsure":    maybe the same event. The reviewer AI gives an opinion and the admin sees the flag.
//   "new":       a different event, including next year's edition of a known one.

// Words that do not tell events apart. Years and edition numbers are removed too, so
// "5ª Edição do Hackathon Ibracon (2027)" and "5ª edição do Hackathon do Ibracon" are both {ibracon}.
const IGNORED_WORDS = new Set([
  "hackathon", "hackathons", "hack", "hacks", "online", "presencial", "hibrido",
  "edicao", "edition", "etapa", "final", "round", "global",
  "de", "do", "da", "dos", "das", "para", "o", "a", "e", "em", "no", "na",
  "the", "of", "and", "for", "in",
]);
const YEAR_WORD = /^20\d{2}$/;
const ORDINAL_WORD = /^\d{1,2}(a|o|st|nd|rd|th)?$/; // "5", "5a" (from "5ª"), "1st"

const SIMILAR_NAME = 0.5; // Jaccard similarity of the name words
const SAME_DATE_DAYS = 3; // a small shift is still the same event (time zone, typo)
const NEARBY_DATE_DAYS = 45; // further apart, but close enough to deserve a look
const DAY_MS = 24 * 60 * 60 * 1000;

function splitWords(text) {
  return String(text ?? "")
    .normalize("NFKD") // "ç" becomes "c" + accent mark, "ª" becomes "a"
    .replace(/\p{M}/gu, "") // drop the accent marks
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

function nameTokens(name) {
  return new Set(splitWords(name).filter(
    (word) => !IGNORED_WORDS.has(word) && !YEAR_WORD.test(word) && !ORDINAL_WORD.test(word),
  ));
}

// Host without "www." plus path without the trailing slash, lowercased. The query string is
// dropped ("?locale=pt-BR", tracking parameters). Returns null for anything that is not a URL.
function normalizeLink(link) {
  let url;
  try {
    url = new URL(link);
  } catch {
    return null;
  }
  return `${url.hostname.replace(/^www\./, "")}${url.pathname.replace(/\/+$/, "")}`.toLowerCase();
}

function linkKeys(event) {
  const links = [event.link, ...(event.alternateLinks ?? [])];
  return new Set(links.map(normalizeLink).filter(Boolean));
}

function countShared(a, b) {
  let shared = 0;
  for (const item of a) {
    if (b.has(item)) shared += 1;
  }
  return shared;
}

// Shared words divided by all distinct words: 1 = same words, 0 = nothing in common.
function jaccard(a, b) {
  const shared = countShared(a, b);
  const total = a.size + b.size - shared;
  return total === 0 ? 0 : shared / total;
}

// Every word of the shorter name is in the longer one: "Hackathon São Paulo" is contained in
// "Arbitrum Open House São Paulo". A weak signal, so on its own it never leads to "duplicate".
function isContained(a, b) {
  const shorter = Math.min(a.size, b.size);
  return shorter > 0 && countShared(a, b) === shorter;
}

function daysBetween(a, b) {
  return Math.abs(Date.parse(`${a}T00:00:00Z`) - Date.parse(`${b}T00:00:00Z`)) / DAY_MS;
}

// Compares the event start. When either side lacks it, compares the registration deadline.
// null means there is no date to compare.
function daysApart(a, b) {
  if (a.eventStart && b.eventStart) return daysBetween(a.eventStart, b.eventStart);
  if (a.registrationEnd && b.registrationEnd) return daysBetween(a.registrationEnd, b.registrationEnd);
  return null;
}

// Years that identify the edition: the ones written in the name plus the year of the first known date.
function editionYears(event) {
  const years = new Set(splitWords(event.name).filter((word) => YEAR_WORD.test(word)));
  const date = event.eventStart ?? event.registrationEnd ?? event.eventEnd;
  if (date) years.add(date.slice(0, 4));
  return years;
}

function differentEditions(a, b) {
  const yearsA = editionYears(a);
  const yearsB = editionYears(b);
  return yearsA.size > 0 && yearsB.size > 0 && countShared(yearsA, yearsB) === 0;
}

// Compares one candidate with one known event.
function classifyPair(candidate, known) {
  const wordsA = nameTokens(candidate.name);
  const wordsB = nameTokens(known.name);
  const nameSimilarity = jaccard(wordsA, wordsB);
  const similarName = nameSimilarity >= SIMILAR_NAME;
  const sharesWords = countShared(wordsA, wordsB) > 0;
  const contained = isContained(wordsA, wordsB);
  const sameLink = linkKeys(candidate).size > 0 && countShared(linkKeys(candidate), linkKeys(known)) > 0;
  const days = daysApart(candidate, known);
  const result = (verdict, reason) => ({ verdict, reason, nameSimilarity });

  if (days === null) {
    if (differentEditions(candidate, known)) return result("new", "different years, no dates to compare");
    if (similarName) return result("duplicate", "similar name, no dates to compare");
    if (sameLink || contained) return result("unsure", "same link or name contained, no dates to compare");
    return result("new", "different name and link");
  }

  // A listing page can hold several events, so the same link only counts when the names share a word.
  if (days <= SAME_DATE_DAYS && (similarName || (sameLink && sharesWords))) {
    return result("duplicate", `${similarName ? "similar name" : "same link"}, dates ${days} days apart`);
  }
  if (days <= NEARBY_DATE_DAYS && (sameLink || similarName || contained)) {
    return result("unsure", `name or link match, dates ${days} days apart`);
  }
  return result("new", `dates ${days} days apart`);
}

const STRENGTH = { new: 0, unsure: 1, duplicate: 2 };

// The best match among the known events: "duplicate" beats "unsure", and between two of the
// same verdict the more similar name wins. Returns { verdict, match, reason }.
function findMatch(candidate, knownEvents) {
  let best = { verdict: "new", match: null, reason: "no similar event" };
  let bestSimilarity = -1;
  for (const known of knownEvents) {
    const { verdict, reason, nameSimilarity } = classifyPair(candidate, known);
    const stronger = STRENGTH[verdict] > STRENGTH[best.verdict];
    const closer = verdict !== "new" && verdict === best.verdict && nameSimilarity > bestSimilarity;
    if (stronger || closer) {
      best = { verdict, match: known, reason };
      bestSimilarity = nameSimilarity;
    }
  }
  return best;
}

// Links of the candidate that the known event does not have yet (to add to alternateLinks).
function linksToAdd(known, candidate) {
  const seen = linkKeys(known);
  const added = [];
  for (const link of [candidate.link, ...(candidate.alternateLinks ?? [])]) {
    const key = normalizeLink(link);
    if (key && !seen.has(key)) {
      seen.add(key);
      added.push(link);
    }
  }
  return added;
}

// Value for Hackathon.dedupeKey (unique index): normalized link + sorted name words + year.
// Example: "srpvalley.srp.com.br/noticia/hackathon-smart-agro-2027|agro-expolondrina-smart|2027"
// The link must already be valid (checked before this step).
function buildDedupeKey(event) {
  const words = [...nameTokens(event.name)].sort().join("-");
  const [year = "undated"] = [...editionYears(event)].sort();
  return `${normalizeLink(event.link)}|${words}|${year}`;
}

module.exports = {
  nameTokens,
  normalizeLink,
  classifyPair,
  findMatch,
  linksToAdd,
  buildDedupeKey,
};
