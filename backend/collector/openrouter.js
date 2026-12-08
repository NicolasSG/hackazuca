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

async function requestOnce(body, fetchFn) {
  let response;
  try {
    response = await fetchFn(OPENROUTER.url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(OPENROUTER.timeoutMs),
    });
  } catch (err) {
    const reason = err.name === "TimeoutError" ? "timeout" : err.message;
    throw new OpenRouterError(`request failed: ${reason}`, { retryable: true });
  }

  if (!response.ok) {
    const text = await response.text();
    // 429 (rate limit) and 5xx are temporary; 400/401/402 will fail again, so no new attempt.
    const retryable = response.status === 429 || response.status >= 500;
    throw new OpenRouterError(`HTTP ${response.status}: ${text.slice(0, 300)}`, { status: response.status, retryable });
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
async function chat(body, { fetch: fetchFn = globalThis.fetch, retries = OPENROUTER.retries, retryDelayMs = OPENROUTER.retryDelayMs } = {}) {
  if (!process.env.OPENROUTER_API_KEY) {
    throw new OpenRouterError("OPENROUTER_API_KEY is not set (run with --env-file=.env from backend/)");
  }

  let lastError;
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    if (attempt > 0) await sleep(retryDelayMs * attempt);
    try {
      return await requestOnce(body, fetchFn);
    } catch (err) {
      if (!err.retryable) throw err;
      lastError = err;
    }
  }
  throw lastError;
}

module.exports = { chat, OpenRouterError };
