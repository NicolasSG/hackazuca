const { test } = require("node:test");
const assert = require("node:assert/strict");
const {
  searchWithModel, buildSearchRequest, extractJsonArray, validateCandidates,
} = require("../collector/search");

test("extractJsonArray finds the array inside text or code fences", () => {
  assert.deepEqual(extractJsonArray("Here they are:\n```json\n[{\"name\": \"A\"}]\n```"), [{ name: "A" }]);
  assert.equal(extractJsonArray("no events found"), null);
  assert.equal(extractJsonArray("[{\"name\": \"A\",]"), null);
});

test("validateCandidates cleans valid items and drops bad links and dates", () => {
  const { candidates, invalid } = validateCandidates([
    {
      name: " Hack The Path ", link: "https://www.hackthepath.com.br/", eventStart: "2027-02-20", eventEnd: "", format: "presencial", city: "", source: "site",
    },
    { name: "Insecure", link: "http://insecure.example.com/" },
    { name: "Bad date", link: "https://a.com.br/", eventStart: "20/02/2027" },
    { link: "https://a.com.br/" },
    "not an object",
  ]);
  assert.equal(invalid, 4);
  assert.deepEqual(candidates, [{
    name: "Hack The Path",
    link: "https://www.hackthepath.com.br/",
    registrationStart: null,
    registrationEnd: null,
    eventStart: "2027-02-20",
    eventEnd: null,
    format: null, // "presencial" is not one of the allowed values
    city: null,
    state: null,
    organizer: null,
    eligibility: null,
  }]);
});

test("the search request uses web search with Exa and a search limit", () => {
  const body = buildSearchRequest("google/gemini-3.8-flash", "2026-12-08");
  assert.deepEqual(body.tools, [{ type: "openrouter:web_search", parameters: { engine: "exa", max_uses: 5 } }]);
  assert.match(body.messages[0].content, /Hoje é 2026-12-08/);
  assert.equal(body.response_format, undefined);
});

test("searchWithModel returns candidates, excerpts and cost", async () => {
  const fakeChat = async () => ({
    content: "[{\"name\": \"Cosmo Hacks\", \"link\": \"https://cosmohacks.devpost.com/\"}, {\"name\": \"x\"}]",
    annotations: [
      { type: "url_citation", url_citation: { url: "https://cosmohacks.devpost.com/", title: "Cosmo Hacks", content: "Dec 19, 2026" } },
      { type: "other" },
    ],
    finishReason: "stop",
    costUsd: 0.03,
  });
  const result = await searchWithModel("m", "2026-12-08", { chat: fakeChat });
  assert.equal(result.found, 2);
  assert.equal(result.invalid, 1);
  assert.equal(result.candidates[0].name, "Cosmo Hacks");
  assert.deepEqual(result.excerpts, [{ url: "https://cosmohacks.devpost.com/", title: "Cosmo Hacks", content: "Dec 19, 2026" }]);
  assert.equal(result.costUsd, 0.03);
  assert.equal(result.problem, null);
});

test("an answer without JSON is reported as a problem and its cost still counts", async () => {
  const fakeChat = async () => ({ content: "I could not find events.", finishReason: "length", costUsd: 0.02 });
  const result = await searchWithModel("m", "2026-12-08", { chat: fakeChat });
  assert.equal(result.found, 0);
  assert.equal(result.costUsd, 0.02);
  assert.match(result.problem, /no JSON array \(finish_reason: length\)/);
});
