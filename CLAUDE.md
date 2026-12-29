# Hackazuca

Full-stack site that lists hackathons for people in Brazil. The backend collector is done: AI web search → validation → duplicate check → read the source → a second AI checks it with quotes → saved as `pending` for Nicolas to approve. The API (Express) is done and meets the back-end requirements in `docs/rubric.md`. The front end is done and published: site `https://hackazuca-frontend.vercel.app`, API `https://hackazuca.vercel.app/api`. Status and every decision: `docs/decisions.md` (read it first in a new session).

## Stack and commands (run in `backend/`)
- Node ≥ 22.12, CommonJS, async/await only. No dependency may be an ES module: Vercel's function loader cannot `require()` one (`tests/vercel.test.js` checks it). Mongoose 9 on local MongoDB (`mongodb://localhost:27017/hackathons`), Joi, cheerio, OpenRouter for the AIs.
- `npm run dev` (API at `http://localhost:3000/api`, restarts on changes) · `npm start` · both need the local MongoDB
- `npm run make-admin -- <email>`: gives a signed-up user the admin role in the database in `DB_URL` (the only way to become admin)
- `npm test` (node --test, no network; API tests use throwaway `hackathons-test-<name>` databases and are skipped when MongoDB is off) · `npm run lint` (airbnb-base)
- `npm run collect -- --dry-run` / `npm run collect` and `npm run eval`: **spend OpenRouter credits**. Use `/collect` and `/run-evals`.
- `npm run eval:compare`: free, compares the last two eval results.
- `npm run backfill`: fills topics, summary and prize of events saved before those fields; `--from-search` spends credits, `--apply` writes the plan it saved. Already done for every stored event.

## Front end (run in `frontend/`)
- Node ≥ 22.22 (React Router 8). Vite 8, React 19, React Router 8 (import from `react-router`; the current API: `<Routes>`, `<Route>`, `<Navigate>`, `useNavigate`), ES modules, plain CSS with BEM blocks in `src/blocks/`, no UI libraries, no axios.
- `npm run dev` (site at `http://localhost:5173`, calls the local API) · `npm run lint` (ESLint with the React hooks rules; must be clean) · `npm run build` needs `VITE_API_URL` (the API address, ending in `/api`).
- Design reference: `docs/design/` (made by Nicolas in Claude Design); colors and fonts are CSS variables in `src/index.css`. Constants in UPPER_CASE in `src/utils/config.js`; every API call in one file (`src/utils/api.js`, from step 3).
- The front-end requirements are in `docs/rubric.md`; check new code against them.

## Layout
- `backend/collector/`: `search.js` (AI 1), `duplicates.js`, `page.js` (fetch + text), `verify.js` (AI 2 + quote checks), `collect.js` (pipeline, takes chat/fetch/store as parameters), `index.js` (CLI), `config.js` (models, limits, `NO_DIRECT_FETCH`).
- `backend/models/`: `Hackathon`, `CollectionRun`. `backend/evals/`: saved cases, scoring, results.
- API: `backend/app.js` (middleware order, startup), `routes/index.js` (every route, under `/api`: public ones first, then `auth` for the rest), `controllers/` (users, favorites, public hackathons, admin), `models/user.js` and `models/favorite.js`, `scripts/makeAdmin.js`, `middlewares/` (validation with Joi, auth, requireAdmin, logger, limiter, errorHandler, requireDatabase), `errors/` (one class per file, all extend `HttpError`), `utils/config.js` (env and dev defaults), `utils/constants.js` (status codes, Portuguese messages), `utils/database.js` (one cached connection).
- Deploy target: Vercel (a project with Root Directory `backend`, another with `frontend`) with MongoDB Atlas. Vercel imports `app.js` without running `start()`, logs to the console and has a read-only filesystem. The API project needs `DB_URL`, `JWT_SECRET` and `ALLOWED_ORIGINS` (the site's address, for CORS); the site project needs `VITE_API_URL`.

## Rules
- Never read, print or change `backend/.env` (OpenRouter key). A hook blocks shell commands that touch it.
- Never fetch devpost.com, not even through a redirect: its terms forbid scripted access. Devpost data comes only from search excerpts.
- Do not spend OpenRouter credits (collect, eval, test scripts) without Nicolas's go-ahead.
- Nothing is approved by code: the collector writes only `pending` or rule-based `rejected`.
- No `eslint-disable` comments of any kind (the rubric forbids them); fix the code instead. `npx eslint .` in `backend/` and in `frontend/` must be clean (a hook lints each edited file).
- Every route that touches the database goes behind `requireDatabase` (after its validation): on Vercel nothing else opens the connection.
- Users only ever see `PUBLIC_HACKATHON_FIELDS` of a hackathon (`utils/constants.js`); status, review, quotes and the rest are for the admin.
- Code, comments, commits and technical docs in English. Chat with Nicolas, site text, `README.md` (it describes the project on its own, with no mention of the rubric or of where the project comes from) and the reviewer's `reason` in Brazilian Portuguese.
- No tracked file names the course, its tutors or its brief (git history aside): `docs/rubric.md` is the project's requirements list, with no source named and no grading points.
- Work one step at a time and explain why. Nicolas reviews before every commit. No push and no GitHub repo without an explicit request.
- `C:/Users/Nicolas/projects` is another git repo (therian-haven); never commit there.
- Dates are `YYYY-MM-DD` strings; "today" is São Paulo time (`rules.todayInSaoPaulo`).
