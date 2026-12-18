# Hackathon aggregator (TripleTen final project)

Full-stack site that lists hackathons for people in Brazil. The backend collector is done: AI web search → validation → duplicate check → read the source → a second AI checks it with quotes → saved as `pending` for Nicolas to approve. Now building the API (Express), which must meet the TripleTen rubric in `docs/rubric.md`. Status and every decision: `docs/decisions.md` (read it first in a new session).

## Stack and commands (run in `backend/`)
- Node ≥ 22, CommonJS, async/await only. Mongoose 9 on local MongoDB (`mongodb://localhost:27017/hackathons`), Joi, cheerio, OpenRouter for the AIs.
- `npm test` (node --test, no network) · `npm run lint` (airbnb-base)
- `npm run collect -- --dry-run` / `npm run collect` and `npm run eval`: **spend OpenRouter credits**. Use `/collect` and `/run-evals`.
- `npm run eval:compare`: free, compares the last two eval results.

## Layout
- `backend/collector/`: `search.js` (AI 1), `duplicates.js`, `page.js` (fetch + text), `verify.js` (AI 2 + quote checks), `collect.js` (pipeline, takes chat/fetch/store as parameters), `index.js` (CLI), `config.js` (models, limits, `NO_DIRECT_FETCH`).
- `backend/models/`: `Hackathon`, `CollectionRun`. `backend/evals/`: saved cases, scoring, results.

## Rules
- Never read, print or change `backend/.env` (OpenRouter key). A hook blocks shell commands that touch it.
- Never fetch devpost.com, not even through a redirect: its terms forbid scripted access. Devpost data comes only from search excerpts.
- Do not spend OpenRouter credits (collect, eval, test scripts) without Nicolas's go-ahead.
- Nothing is approved by code: the collector writes only `pending` or rule-based `rejected`.
- No `eslint-disable` comments of any kind (the rubric forbids them); fix the code instead. `npx eslint .` in `backend/` must be clean.
- Code, comments, commits and technical docs in English. Chat with Nicolas, site text and the reviewer's `reason` in Brazilian Portuguese.
- Work one step at a time and explain why. Nicolas reviews before every commit. No push and no GitHub repo without an explicit request.
- `C:/Users/Nicolas/projects` is another git repo (therian-haven); never commit there.
- Dates are `YYYY-MM-DD` strings; "today" is São Paulo time (`rules.todayInSaoPaulo`).
