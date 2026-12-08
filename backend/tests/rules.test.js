const { test } = require("node:test");
const assert = require("node:assert/strict");
const { isIsoDate, isPublicHttpsUrl, todayInSaoPaulo } = require("../collector/rules");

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
    // eslint-disable-next-line no-script-url -- the test checks that this scheme is rejected
    "javascript:alert(1)",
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
