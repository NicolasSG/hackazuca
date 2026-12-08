// The only place that talks to OpenRouter: timeout, one new attempt on temporary errors, and cost.
// The API key comes from backend/.env (loaded with node --env-file) and is never logged.

const { setTimeout: sleep } = require("node:timers/promises");
const { OPENROUTER } = require("./config");

class OpenRouterError extends Error {
  constructor(message, { status = null, retryable = false } = {}) {
    super(message);
    this.name = "OpenRouterError";
    this.status = status;
    this.retryable = retryable;
  }
}

// OpenRouter wraps the provider's error: {"error": {"message": "Provider returned error",
// "metadata": {"raw": "<provider JSON>"}}}. The useful part is the provider's own message.
function describeError(text) {
  try {
    const { error } = JSON.parse(text);
    let message = error?.message ?? text;
    const raw = error?.metadata?.raw;
    if (raw) {
      try {
        message += `: ${JSON.parse(raw).error?.message ?? raw}`;
      } catch {
        message += `: ${raw}`;
      }
    }
    return message.slice(0, 600);
  } catch {
    return text.slice(0, 600);
  }
}

async function requestOnce(body, fetchFn, timeoutMs) {
  let response;
  try {
    response = await fetchFn(OPENROUTER.url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (err) {
    const reason = err.name === "TimeoutError" ? "timeout" : err.message;
    throw new OpenRouterError(`request failed: ${reason}`, { retryable: true });
  }

  if (!response.ok) {
    const text = await response.text();
    // 429 (rate limit) and 5xx are temporary; 400/401/402 will fail again, so no new attempt.
    const retryable = response.status === 429 || response.status >= 500;
    throw new OpenRouterError(`HTTP ${response.status}: ${describeError(text)}`, { status: response.status, retryable });
  }

  const data = await response.json();
  if (data.error) throw new OpenRouterError(`API error: ${data.error.message ?? JSON.stringify(data.error)}`);

  const choice = data.choices?.[0];
  return {
    content: choice?.message?.content ?? "",
    annotations: choice?.message?.annotations ?? [], // url_citation excerpts when web search ran
    finishReason: choice?.finish_reason ?? null, // "length" means max_tokens cut the answer
    model: data.model ?? body.model,
    costUsd: Number(data.usage?.cost ?? 0),
  };
}

// Sends one Chat Completions request. Returns { content, annotations, finishReason, model, costUsd }.
// A request that timed out on our side may still be billed by OpenRouter; the cost of that
// attempt is unknown, so the run's total can be slightly lower than the real charge.
async function chat(body, {
  fetch: fetchFn = globalThis.fetch,
  retries = OPENROUTER.retries,
  retryDelayMs = OPENROUTER.retryDelayMs,
  timeoutMs = OPENROUTER.timeoutMs,
} = {}) {
  if (!process.env.OPENROUTER_API_KEY) {
    throw new OpenRouterError("OPENROUTER_API_KEY is not set (run with --env-file=.env from backend/)");
  }

  let lastError;
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    if (attempt > 0) await sleep(retryDelayMs * attempt);
    try {
      return await requestOnce(body, fetchFn, timeoutMs);
    } catch (err) {
      if (!err.retryable) throw err;
      lastError = err;
    }
  }
  throw lastError;
}

module.exports = { chat, OpenRouterError };
