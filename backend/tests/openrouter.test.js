const { test, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const { chat } = require("../collector/openrouter");

// Each test file runs in its own process, so this fake key never reaches other tests.
beforeEach(() => {
  process.env.OPENROUTER_API_KEY = "test-key";
});

const ok = () => new Response(JSON.stringify({
  model: "anthropic/claude-haiku-5.5",
  choices: [{ message: { content: "{}", annotations: [] }, finish_reason: "stop" }],
  usage: { cost: 0.0012 },
}), { status: 200 });
const fail = (status) => new Response("{\"error\":{\"message\":\"nope\"}}", { status });

function sequence(...answers) {
  let calls = 0;
  const fetchFn = async () => {
    const next = answers[calls];
    calls += 1;
    if (next instanceof Error) throw next;
    return next();
  };
  fetchFn.count = () => calls;
  return fetchFn;
}

test("returns content, model and cost", async () => {
  const result = await chat({ model: "x" }, { fetch: sequence(ok) });
  assert.deepEqual(result, {
    content: "{}", annotations: [], finishReason: "stop", model: "anthropic/claude-haiku-5.5", costUsd: 0.0012,
  });
});

test("tries once more after a temporary error", async () => {
  const fetchFn = sequence(() => fail(503), ok);
  const result = await chat({ model: "x" }, { fetch: fetchFn, retryDelayMs: 0 });
  assert.equal(result.costUsd, 0.0012);
  assert.equal(fetchFn.count(), 2);
});

test("does not repeat a request that will fail again", async () => {
  const fetchFn = sequence(() => fail(400), ok);
  await assert.rejects(chat({ model: "x" }, { fetch: fetchFn, retryDelayMs: 0 }), { status: 400 });
  assert.equal(fetchFn.count(), 1);
});

test("gives up after the second network failure", async () => {
  const fetchFn = sequence(new TypeError("fetch failed"), new TypeError("fetch failed"), ok);
  await assert.rejects(chat({ model: "x" }, { fetch: fetchFn, retryDelayMs: 0 }), /request failed: fetch failed/);
  assert.equal(fetchFn.count(), 2);
});

test("fails before any request when the key is missing", async () => {
  delete process.env.OPENROUTER_API_KEY;
  const fetchFn = sequence(ok);
  await assert.rejects(chat({ model: "x" }, { fetch: fetchFn }), /OPENROUTER_API_KEY is not set/);
  assert.equal(fetchFn.count(), 0);
});

test("errors show the provider's own message", async () => {
  const providerError = JSON.stringify({ type: "error", error: { type: "invalid_request_error", message: "Schemas contains too many parameters with union types" } });
  const body = JSON.stringify({ error: { message: "Provider returned error", code: 400, metadata: { raw: providerError } } });
  const fetchFn = sequence(() => new Response(body, { status: 400 }));
  await assert.rejects(
    chat({ model: "x" }, { fetch: fetchFn }),
    { message: "HTTP 400: Provider returned error: Schemas contains too many parameters with union types" },
  );
});
