// Pure functions for the /admin page: the open tab, how a stored field reads, and what the
// admin's corrections change.
import {
  DATE_FIELDS, FORMAT_NAMES, REVIEW_FIELDS, REVIEW_OPTIONAL_TEXT_FIELDS, REVIEW_TABS, TIME_ZONE,
  TOPIC_NAMES,
} from "./config";
import { formatDate } from "./hackathons";


// The tab in the address (?status=approved). A missing or unknown status opens the first tab.
export function getReviewTab(searchParams) {
  const status = searchParams.get("status");
  return REVIEW_TABS.find((tab) => tab.status === status) ?? REVIEW_TABS[0];
}

// A moment the API stores with its time (createdAt, foundAt), as its day in São Paulo.
export function formatMoment(dateTime) {
  return new Date(dateTime).toLocaleDateString("pt-BR", { timeZone: TIME_ZONE });
}

// A stored field as the admin reads it, or "" when it is empty.
export function describeField(hackathon, name) {
  const value = hackathon[name];
  if (value === null || value === undefined || value === "") return "";
  if (name === "topics") return value.map((topic) => TOPIC_NAMES[topic] ?? topic).join(", ");
  if (name === "format") return FORMAT_NAMES[value] ?? value;
  if (DATE_FIELDS.includes(name)) return formatDate(value);
  return value;
}

// The reviewer AI's quotes for a field: { value, quote, confirmed }, one per topic for the topics.
// `confirmed` is false when the code did not find the quote in the source.
export function getEvidence(hackathon, name) {
  const field = name === "topics" ? "topic" : name;
  return (hackathon.review?.evidence ?? []).filter((item) => item.field === field && item.quote);
}

// The dates a later collection found changed in the source and that are not applied yet.
export function getOpenSuggestions(hackathon) {
  return hackathon.suggestedChanges
    .filter((change) => hackathon[change.field] !== change.suggestedValue);
}

// The edit form starts with the stored values, with "" for an empty field, as inputs need.
export function getEditValues(hackathon) {
  const values = { format: hackathon.format ?? "", topics: [...hackathon.topics] };
  ["name", "link", ...REVIEW_OPTIONAL_TEXT_FIELDS, ...DATE_FIELDS].forEach((name) => {
    values[name] = hackathon[name] ?? "";
  });
  return values;
}

// What the form changes, as the API takes it: only the changed fields, trimmed, with null for a
// field left empty. {} when nothing changed.
export function getEditChanges(values, hackathon) {
  const changes = {};
  ["name", "link", ...REVIEW_OPTIONAL_TEXT_FIELDS, ...DATE_FIELDS, "format"].forEach((name) => {
    const value = values[name].trim() || null;
    if (value !== (hackathon[name] ?? null)) changes[name] = value;
  });
  const { topics } = values;
  if (topics.length !== hackathon.topics.length
    || topics.some((topic, index) => topic !== hackathon.topics[index])) {
    changes.topics = topics;
  }
  return changes;
}

// The public fields of a stored event (the ones the corrections form edits, the same as the API's
// public list), for updating a card without the admin's review data.
export const getPublicFields = (hackathon) => Object.fromEntries(
  REVIEW_FIELDS.map(({ name }) => [name, hackathon[name]]),
);
