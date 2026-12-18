const { test } = require("node:test");
const assert = require("node:assert/strict");
const {
  isIsoDate, isPublicHttpsUrl, todayInSaoPaulo, closedReason,
} = require("../collector/rules");

test("isIsoDate accepts real calendar days in YYYY-MM-DD", () => {
  assert.equal(isIsoDate("2027-01-22"), true);
  assert.equal(isIsoDate("2028-02-29"), true); // leap year
});

test("isIsoDate rejects other formats and impossible days", () => {
  for (const value of ["22/01/2027", "2027-1-22", "2027-02-30", "2027-02-29", "2027-13-01", "", null, undefined, 20270122]) {
    assert.equal(isIsoDate(value), false, `expected ${value} to be rejected`);
  }
});

test("isPublicHttpsUrl accepts public https pages", () => {
  assert.equal(isPublicHttpsUrl("https://desafios.enap.gov.br/desafios/inova-car/"), true);
  assert.equal(isPublicHttpsUrl("https://luma.com/ht2m9x4x?locale=pt-BR"), true);
});

test("isPublicHttpsUrl rejects http, local addresses and other schemes", () => {
  const rejected = [
    "http://www.hackthepath.com.br/",
    "https://localhost:3000/admin",
    "https://api.localhost/",
    "https://127.0.0.1/",
    "https://192.168.0.1/",
    "https://[::1]/",
    "https://intranet/",
    "https://user:pass@example.com/",
    // Built from parts: written whole, this URL trips the no-script-url lint rule.
    ["javascript", "alert(1)"].join(":"),
    "ftp://example.com/file",
    "not a url",
    null,
  ];
  for (const value of rejected) {
    assert.equal(isPublicHttpsUrl(value), false, `expected ${value} to be rejected`);
  }
});

test("todayInSaoPaulo uses the São Paulo calendar day, not the UTC one", () => {
  // 02:30 UTC on Dec 9 is still 23:30 on Dec 8 in São Paulo (UTC-3).
  assert.equal(todayInSaoPaulo(new Date("2026-12-09T02:30:00Z")), "2026-12-08");
  assert.equal(todayInSaoPaulo(new Date("2026-12-09T03:30:00Z")), "2026-12-09");
});

test("closedReason uses the registration deadline first, then the event dates", () => {
  const today = "2026-12-08";
  assert.equal(closedReason({ registrationEnd: "2026-11-30", eventStart: "2026-12-12" }, today), "Inscrições encerradas em 30/11/2026.");
  assert.equal(closedReason({ registrationEnd: "2026-12-08" }, today), null); // the last day is still open
  assert.equal(closedReason({ eventStart: "2026-02-07" }, today), "O evento já aconteceu (07/02/2026).");
  assert.equal(closedReason({ eventStart: "2026-12-01", eventEnd: "2026-12-20" }, today), null); // still running
  assert.equal(closedReason({}, today), null); // no confirmed date: the admin decides
});
