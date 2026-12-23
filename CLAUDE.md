# Hackathon aggregator (TripleTen final project)

Full-stack site that lists hackathons for people in Brazil. The backend collector is done: AI web search → validation → duplicate check → read the source → a second AI checks it with quotes → saved as `pending` for Nicolas to approve. The API (Express) is done and meets stage 2 of the TripleTen rubric in `docs/rubric.md`; now building the front end (stage 3). Status and every decision: `docs/decisions.md` (read it first in a new session).

## Stack and commands (run in `backend/`)
- Node ≥ 22.12 (celebrate 16 is an ES module loaded with `require`), CommonJS, async/await only. Mongoose 9 on local MongoDB (`mongodb://localhost:27017/hackathons`), Joi, cheerio, OpenRouter for the AIs.
- `npm run dev` (API at `http://localhost:3000/api`, restarts on changes) · `npm start` · both need the local MongoDB
- `npm run make-admin -- <email>`: gives a signed-up user the admin role in the database in `DB_URL` (the only way to become admin)
- `npm test` (node --test, no network; API tests use throwaway `hackathons-test-<name>` databases and are skipped when MongoDB is off) · `npm run lint` (airbnb-base)
- `npm run collect -- --dry-run` / `npm run collect` and `npm run eval`: **spend OpenRouter credits**. Use `/collect` and `/run-evals`.
- `npm run eval:compare`: free, compares the last two eval results.

## Layout
- `backend/collector/`: `search.js` (AI 1), `duplicates.js`, `page.js` (fetch + text), `verify.js` (AI 2 + quote checks), `collect.js` (pipeline, takes chat/fetch/store as parameters), `index.js` (CLI), `config.js` (models, limits, `NO_DIRECT_FETCH`).
- `backend/models/`: `Hackathon`, `CollectionRun`. `backend/evals/`: saved cases, scoring, results.
- API: `backend/app.js` (middleware order, startup), `routes/index.js` (every route, under `/api`: public ones first, then `auth` for the rest), `controllers/` (users, favorites, public hackathons, admin), `models/user.js` and `models/favorite.js`, `scripts/makeAdmin.js`, `middlewares/` (validation with celebrate, auth, requireAdmin, logger, limiter, errorHandler, requireDatabase), `errors/` (one class per file, all extend `HttpError`), `utils/config.js` (env and dev defaults), `utils/constants.js` (status codes, Portuguese messages), `utils/database.js` (one cached connection).
- Deploy target: Vercel (Root Directory `backend`) with MongoDB Atlas. Vercel imports `app.js` without running `start()`, logs to the console and has a read-only filesystem.

## Rules
- Never read, print or change `backend/.env` (OpenRouter key). A hook blocks shell commands that touch it.
- Never fetch devpost.com, not even through a redirect: its terms forbid scripted access. Devpost data comes only from search excerpts.
- Do not spend OpenRouter credits (collect, eval, test scripts) without Nicolas's go-ahead.
- Nothing is approved by code: the collector writes only `pending` or rule-based `rejected`.
- No `eslint-disable` comments of any kind (the rubric forbids them); fix the code instead. `npx eslint .` in `backend/` must be clean.
- Every route that touches the database goes behind `requireDatabase` (after its validation): on Vercel nothing else opens the connection.
- Users only ever see `PUBLIC_HACKATHON_FIELDS` of a hackathon (`utils/constants.js`); status, review, quotes and the rest are for the admin.
- Code, comments, commits and technical docs in English. Chat with Nicolas, site text, `README.md` (read by the TripleTen reviewers) and the reviewer's `reason` in Brazilian Portuguese.
- Work one step at a time and explain why. Nicolas reviews before every commit. No push and no GitHub repo without an explicit request.
- `C:/Users/Nicolas/projects` is another git repo (therian-haven); never commit there.
- Dates are `YYYY-MM-DD` strings; "today" is São Paulo time (`rules.todayInSaoPaulo`).
