// Collector settings in one place. Models change often on OpenRouter, so no other file names one.

module.exports = {
  // AI 1: two models, because together they found every valid event in the 2026-12-03 test.
  // The preview model may be retired: if its searches fail, replace it here.
  SEARCH_MODELS: ["google/gemini-3.8-flash", "google/gemini-3-flash-preview"],
  SEARCH_MAX_TOKENS: 6000,
  // Exa costs about US$ 0.007 per search; max_uses caps how many searches one answer may run.
  SEARCH_TOOL: { type: "openrouter:web_search", parameters: { engine: "exa", max_uses: 5 } },
  SEARCH_TIMEOUT_MS: 180000, // a search answer runs several web searches before writing

  // The collection stops before the next paid call once the cost reaches this value.
  // Override with MAX_COST_USD in .env or --max-cost on the command line.
  MAX_COST_USD: 0.25,
  DEFAULT_DB_URL: "mongodb://localhost:27017/hackathons",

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
