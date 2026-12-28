// What the home page works out from a hackathon's dates, format and place: its situation, how
// long it lasts, the date its card shows, the filters and the sorting. Dates are YYYY-MM-DD
// strings: they compare correctly as text, and they are never turned into a Date for display
// (a day without a time becomes midnight UTC, which is the day before in Brazil).
import {
  ALL_OPTION, DURATION_RANGES, MONTH_ABBREVIATIONS, TIME_ZONE,
} from "./config";

// Today's date in São Paulo, as YYYY-MM-DD (the "sv-SE" locale writes dates that way).
export function getToday(now = new Date()) {
  return now.toLocaleDateString("sv-SE", { timeZone: TIME_ZONE });
}

// The last day the event happens, as the API uses it to put ended events at the end of the list.
function getLastDate({ eventEnd, eventStart, registrationEnd }) {
  return eventEnd ?? eventStart ?? registrationEnd ?? null;
}

// "finished" (the event is over), "soon" (registration opens later), "closed" (registration is
// over, the event is not), "open", or null when the event has no dates at all.
export function getStatus(hackathon, today) {
  const { registrationStart, registrationEnd, eventStart } = hackathon;
  const lastDate = getLastDate(hackathon);
  if (lastDate && lastDate < today) return "finished";
  if (registrationStart && registrationStart > today) return "soon";
  // When the deadline is not known, registration is taken to close when the event starts.
  const deadline = registrationEnd ?? eventStart;
  if (deadline && deadline < today) return "closed";
  return lastDate || registrationStart ? "open" : null;
}

function toDayNumber(isoDate) {
  const [year, month, day] = isoDate.split("-").map(Number);
  return Date.UTC(year, month - 1, day) / (24 * 60 * 60 * 1000);
}

// How many days the event lasts, counting the first and the last day, or null when a date is
// missing (or the dates are the wrong way round).
export function getDurationDays({ eventStart, eventEnd }) {
  if (!eventStart || !eventEnd) return null;
  const days = toDayNumber(eventEnd) - toDayNumber(eventStart) + 1;
  return days > 0 ? days : null;
}

// The shortest range that fits, for the card, or null.
export function getDurationRange(hackathon) {
  const days = getDurationDays(hackathon);
  if (days === null) return null;
  return DURATION_RANGES.find(({ minDays, maxDays }) => days >= minDays && days <= maxDays);
}

// The date the card shows in large type, and what it means.
export function getMainDate(hackathon, status, today) {
  const {
    registrationStart, registrationEnd, eventStart, eventEnd,
  } = hackathon;
  if (status === "soon") return { label: "Inscrições abrem em", date: registrationStart };
  if (status === "finished") return { label: "Terminou em", date: getLastDate(hackathon) };
  if (status === "open" && registrationEnd) return { label: "Inscrições até", date: registrationEnd };
  if (status === "open" && registrationStart) {
    return { label: "Inscrições abertas desde", date: registrationStart };
  }
  if (eventStart && eventStart >= today) return { label: "Começa em", date: eventStart };
  if (eventEnd) return { label: "Termina em", date: eventEnd };
  return { label: "Datas não informadas", date: null };
}

// "2027-01-12" → { dayMonth: "12 jan", year: "2027" }
export function formatShortDate(isoDate) {
  const [year, month, day] = isoDate.split("-");
  return { dayMonth: `${Number(day)} ${MONTH_ABBREVIATIONS[Number(month) - 1]}`, year };
}

// "2027-01-12" → "12/01/2027"
export const formatDate = (isoDate) => isoDate.split("-").reverse().join("/");

export function describeEventDates({ eventStart, eventEnd }) {
  if (eventStart && eventEnd) {
    return eventStart === eventEnd
      ? formatDate(eventStart)
      : `${formatDate(eventStart)} a ${formatDate(eventEnd)}`;
  }
  if (eventStart) return `a partir de ${formatDate(eventStart)} (fim não informado)`;
  if (eventEnd) return `até ${formatDate(eventEnd)}`;
  return "datas não informadas";
}

export function describePlace({ format, city, state }) {
  if (format === "online") return "online";
  return [city, state].filter(Boolean).join(", ") || "não informado";
}

// `filters` has one value per group of FILTER_GROUPS (config.js); ALL_OPTION lets everything in.
export function matchesFilters(hackathon, filters, today) {
  if (filters.status !== ALL_OPTION && getStatus(hackathon, today) !== filters.status) {
    return false;
  }
  if (filters.format !== ALL_OPTION && hackathon.format !== filters.format) return false;
  if (filters.duration !== ALL_OPTION) {
    const range = DURATION_RANGES.find(({ value }) => value === filters.duration);
    const days = getDurationDays(hackathon);
    if (days === null || days < range.minDays || days > range.maxDays) return false;
  }
  return true;
}

// Ascending, with missing values last.
function compareValues(first, second) {
  if (first === second) return 0;
  if (first === null || first === undefined) return 1;
  if (second === null || second === undefined) return -1;
  return first < second ? -1 : 1;
}

const compareNames = (first, second) => first.name.localeCompare(second.name, "pt-BR");

const SORT_VALUES = {
  deadline: (hackathon) => hackathon.registrationEnd,
  eventDate: (hackathon) => hackathon.eventStart,
  duration: (hackathon) => getDurationDays(hackathon),
};

// Where an event goes before its sort value counts: ended events always go last (the most recent
// first), and when sorting by deadline, events whose registration is over come after the rest.
function getSortGroup(status, sortBy) {
  if (status === "finished") return 2;
  if (sortBy === "deadline" && status === "closed") return 1;
  return 0;
}

// A sorted copy. `sortBy` is a value of SORT_OPTIONS (config.js); names break ties.
export function sortHackathons(hackathons, sortBy, today) {
  if (sortBy === "name") return [...hackathons].sort(compareNames);

  const getValue = SORT_VALUES[sortBy];
  const entries = hackathons.map((hackathon) => ({
    hackathon,
    group: getSortGroup(getStatus(hackathon, today), sortBy),
  }));
  entries.sort((first, second) => {
    if (first.group !== second.group) return first.group - second.group;
    const byValue = first.group === 2
      ? compareValues(getLastDate(second.hackathon), getLastDate(first.hackathon))
      : compareValues(getValue(first.hackathon), getValue(second.hackathon));
    return byValue || compareNames(first.hackathon, second.hackathon);
  });
  return entries.map(({ hackathon }) => hackathon);
}
