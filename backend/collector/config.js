// Collector settings in one place. Models change often on OpenRouter, so no other file names one.

module.exports = {
  // AI 2: reads the source text and quotes the evidence. No tools.
  VERIFY_MODEL: "anthropic/claude-haiku-5.5",
  // Haiku thinks before answering; with 1500 the thinking used the whole limit and the JSON never came.
  VERIFY_MAX_TOKENS: 6000,

  // Domains whose terms forbid scripted access. The code never requests them, not even through a
  // redirect; verification uses the search excerpts instead. Subdomains are included.
  NO_DIRECT_FETCH: ["devpost.com"],

  PAGE: {
    timeoutMs: 15000,
    maxBytes: 3_000_000, // stop reading huge pages; event details are near the top anyway
    maxRedirects: 5,
    maxChars: 20000, // text sent to the AI (about 5k tokens, under US$ 0.001 with Haiku)
    minChars: 200, // less than this is not enough to verify anything
    userAgent: "Mozilla/5.0 (compatible; hackathon-collector/0.1)",
  },

  OPENROUTER: {
    url: "https://openrouter.ai/api/v1/chat/completions",
    timeoutMs: 90000,
    retries: 1, // one new attempt on timeouts, 429 and 5xx
    retryDelayMs: 3000,
  },
};
