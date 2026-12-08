// Pure rules shared by the models and the collector. No I/O here, so they are easy to test.

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const IPV4_PATTERN = /^\d{1,3}(\.\d{1,3}){3}$/;

// "2027-01-22" is valid; "2027-02-30", "22/01/2027" and "2027-1-22" are not.
// The round trip through Date rejects days that do not exist in the calendar.
function isIsoDate(value) {
  if (typeof value !== "string" || !ISO_DATE_PATTERN.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

// Links come from an AI answer, so only public https pages are accepted.
// Blocking localhost and IP addresses keeps the collector from requesting
// machines on the local network if a model returns a bad link.
function isPublicHttpsUrl(value) {
  if (typeof value !== "string") return false;

  let url;
  try {
    url = new URL(value);
  } catch {
    return false;
  }

  const host = url.hostname.toLowerCase();
  if (url.protocol !== "https:") return false;
  if (url.username || url.password) return false;
  if (host === "localhost" || host.endsWith(".localhost") || !host.includes(".")) return false;
  if (IPV4_PATTERN.test(host) || host.startsWith("[")) return false;
  return true;
}

// Today's date in São Paulo as YYYY-MM-DD (the "sv-SE" locale writes dates in that format).
// Using the server's UTC date would turn 21:00 in São Paulo into "tomorrow".
function todayInSaoPaulo(now = new Date()) {
  return now.toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
}

const toBrazilianDate = (isoDate) => isoDate.split("-").reverse().join("/");

// Why a verified event can no longer be joined, in Portuguese for the admin, or null.
// Only dates confirmed in the source are passed here, so a wrong date from the search never
// rejects an event by itself. YYYY-MM-DD strings compare correctly as text.
function closedReason(confirmed, today) {
  if (confirmed.registrationEnd) {
    return confirmed.registrationEnd < today
      ? `Inscrições encerradas em ${toBrazilianDate(confirmed.registrationEnd)}.`
      : null;
  }
  const lastDay = confirmed.eventEnd ?? confirmed.eventStart;
  return lastDay && lastDay < today ? `O evento já aconteceu (${toBrazilianDate(lastDay)}).` : null;
}

module.exports = {
  isIsoDate, isPublicHttpsUrl, todayInSaoPaulo, closedReason,
};
