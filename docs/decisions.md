# Decisions and status

Short log so any session can pick up where the last one stopped. First delivery: the collector, up to the database (done). Second delivery: the API, checked against the back-end requirements in `docs/rubric.md` (done). Third delivery: the front end (the front-end requirements there), with the deploy at the end (done: published on 2026-12-29).

## Status: second delivery (API)

| Step | State |
|---|---|
| 1. Rubric baseline (`_id` lint exception, no `eslint-disable` comments, rubric checklist) | done |
| 2. API skeleton (`app.js`, `routes/index.js` under `/api`, config, constants, helmet, rate limiter, CORS, request and error logs, error classes, central error handler, `start` and `dev` scripts), ready for Vercel | done |
| 3. Users (model with hashed password, `/signup`, `/signin` with JWT, auth middleware, `/users/me`, celebrate validation) | done |
| 4. Favorites (the rubric's "saved data": GET, POST, DELETE by `_id`, owner check) | done |
| 5. Hackathons (public list of approved events, admin routes to review the pending ones) | done |
| 6. Rubric review (a subagent checks every item of `docs/rubric.md`), fixes and `README.md` | done |

## Status: third delivery (front end)

| Step | State |
|---|---|
| 0a. Topics, summary and prize: reviewer AI, quote checks, model, API, tests | done |
| 0b. Evals with Haiku (about US$ 0.025, needs Nicolas's go-ahead) | done (2 runs; the summary rule was tightened between them) |
| 0c. Fill in the 12 saved events (about US$ 0.015, needs Nicolas's go-ahead) | done (US$ 0.0175) |
| 0d. API: the public list also returns ended events, for "Finalizado" | done |
| 1. Base: `frontend/` with Vite, React and the current React Router; design reference in `docs/design/`, local fonts, logo | done |
| 2. Look: header, hero, footer, page layout for desktop and phone, "Como conferimos os eventos" page | done |
| 3. Login: "Entrar" and "Cadastrar" popups, token in `localStorage` checked with `/users/me`, "Sair", `CurrentUserContext` | done |
| 4. Hackathon list: cards, filters (Situação, Duração, Formato) and sorting, all in the browser | done |
| 5. Favorites: save and remove on the cards, protected `/favoritos` page | done |
| 6. Admin page (`/admin`): review the events (AI verdict, quotes, suggested dates), approve, reject, fix fields | done |
| 7. Review against the front-end requirements in `docs/rubric.md` (a subagent) | done |
| 8. GitHub repository and deploy (Vercel ×2, MongoDB Atlas) | done (see "Deploy") |
| 9. Cards: the heart in the top right corner, an admin's pencil in the bottom left one on the home page; the same line above and below the blue band | done (see "After the deploy") |
| 10. Dark theme with a header button, the choice saved in localStorage | done (see "Dark theme") |
| 11. Phones: the filters behind a "Filtros" button, a menu for a logged-in user's links | done (see "Phone layout") |

## Status: first delivery (collector)

| Step | State |
|---|---|
| 1. Repository and base | done |
| 2. Models (`Hackathon`, `CollectionRun`) | done |
| 3. Duplicate detection | done |
| 4. Source page and AI verification | done |
| 5. Orchestration (`npm run collect`) | done |
| 6. Evals (`npm run eval`) | done (goal met: Haiku 14/15, 2026-12-08) |
| 7. Claude Code setup (CLAUDE.md, hooks, skills, MCP) | done (first real collection saved, 2026-12-09) |

## Decisions

- **Own git repository in this folder.** `C:/Users/Nicolas/projects` is another repo (remote `therian-haven`); nothing here may be committed there.
- **Language:** code, comments, commits and technical docs in English. Site text, the AI reviewer's `reason` and `README.md` (it describes the project on its own, with no mention of the rubric or of where the project comes from) in Portuguese.
- **Fixed pipeline, not an autonomous agent:** the steps never change, so they can be tested and the cost is predictable.
- **Search:** `google/gemini-3.8-flash` + `google/gemini-3-flash-preview`. Together they found every valid event in the 2026-12-03 test.
- **Verification:** `anthropic/claude-haiku-5.5` reads the source text (no tools) and must quote evidence; code checks each quote exists in the source.
- **Nothing is approved automatically.** The collector only writes `pending` or rule-based `rejected`.
- **Devpost:** allowed in search results, but its terms forbid scripted access, so the code never fetches devpost.com pages (`NO_DIRECT_FETCH`). Verification uses the search excerpts instead.
- **Dates stored as `YYYY-MM-DD` strings:** a `Date` without time is UTC midnight and shows as the previous day in São Paulo.
- **CommonJS + async/await**, same structure as `web_project_api_full`, so the future API can reuse the models.
- **Run manually**, about once a week (`npm run collect`). Scheduling comes with the deploy.
- **ESLint (airbnb-base):** `no-await-in-loop` and `no-restricted-syntax` are off because the collector is sequential on purpose (one request at a time, easy to read and to stop on the cost limit).
- **`createdAt` is "first seen"** (Mongoose timestamps) and `lastSeenAt` is updated whenever a collection finds the event again.
- **Unique `dedupeKey` index** is the last guard against saving one event twice, even if the duplicate logic has a bug.
- **Links must be public `https`** (no localhost, IPs or credentials): they come from AI answers and the collector will fetch them.
- **Model tests use `validate()`**, which needs no database, so `npm test` runs even with MongoDB off.
- **Duplicate rules were tuned on the 2026-12-03 data** (8 of 11 repeated pairs caught, 3 left as `unsure`, 1 false alarm, no wrong merge). Watch them on new runs before trusting them more.
- **The same link alone is not enough for `duplicate`:** listing pages (e.g. `submitly.com.br/eventos`) hold several events, so the names must share at least one word.
- **Years separate editions when there are no dates to compare:** "Smart Agro 2027" and "Smart Agro 2028" are different events even without dates.
- **`config.js` and `openrouter.js` came in step 4** (planned for step 5) because the verification already calls OpenRouter.
- **Redirects are followed by hand** and every hop is checked (public https, not in `NO_DIRECT_FETCH`): a link could redirect to devpost.com or to the local network.
- **JSON-LD times in UTC are shown in São Paulo time** so a 21:30 event does not move to the next day. Structured data goes first in the text, so the character limit never cuts the dates.
- **The reviewer AI does not see the search AI's dates:** it must find them in the source instead of repeating a wrong year.
- **Code checks every quote:** it must exist in the source (ignoring case, spaces and curly quotes); a date also needs its year somewhere in the source and its day in the quote. An `approve` with any unconfirmed field, or with no confirmed registration deadline or start date, becomes `unsure`.
- **Fake `<source>` tags in page text are removed** before the prompt is built (prompt injection).
- **No `temperature` in the verification request:** Claude Haiku 5.5 rejects sampling parameters other than the default.
- **News pages show today's date in the header** (seen on the Energisa page): the year in the page is not always the event's year, which is why the year check alone is not enough and the evals include that case.
- **Search answers are plain JSON in the text, not `response_format`:** that is what worked with web search on 2026-12-03; the docs do not say whether a strict schema works together with the search tool.
- **The search prompt is in Portuguese** (JSON keys in English). An English prompt was tried in the first dry run and returned mostly international events.
- **The pipeline receives the database, AI and fetch as parameters** (`collect.js`); `index.js` only wires them. The whole flow is tested with fakes, and the dry run uses a store that reads the real database and writes nothing (not even the `CollectionRun`).
- **A repeated event whose search dates differ is read again**; only dates the reviewer confirmed become `suggestedChanges` (not for events rejected by the admin or created in the same run).
- **`unsure` + reviewer says `sameEvent: true`:** the links go to the stored event and no new record is created.
- **Rule rejection uses confirmed dates only:** registration deadline first, otherwise the event's last day.
- **Cost limit is checked before every paid call,** so a run can pass it by the cost of one call. Candidates not processed are listed as skipped.
- **The reviewer's schema has no union types:** Anthropic refused the first schema (21 `anyOf`/nullable fields). Fields now come as a list of `{ field, value, quote }` and `sameEvent` as `yes`/`no`/`not_asked`; a test keeps `anyOf` and `null` out of the schema.
- **OpenRouter errors show the provider's message** (`error.metadata.raw`); without it the 400 above only said "Provider returned error".
- **Search excerpts count for pages below the event link:** the search reads `twilio.devpost.com/rules` or `/details/dates`, not the front page. Pages above the link are not used (`/hackathon` is the global event, `/hackathon/brazil` the Brazilian round). Before this, 8 of 9 Devpost events in dry run 2 had no source.

## Dry run findings (2026-12-08)

- **Search costs about US$ 0.14 per run** (0.09 + 0.05), more than double the US$ 0.06 estimate. Verification costs about US$ 0.001 per event, as expected.
- **Dry run 2:** 18 candidates, half from Devpost and mostly international. Brazilian events from 2026-12-03 found again: InovaCAR, Hack The Path, AICD.
- **Eligibility ("open to people in Brazil?") is often unknown** in the source.
- **Seen problems the pipeline handled:** a 2025 edition link rejected by rule (Brackeys), a startup competition rejected by the reviewer (Imagine Cup), an aggregator page left as `unsure` (Cosmo Hacks via apogee.community), a site answering HTTP 429 (Arbitrum).

## Evals (step 6)

- **Cases are saved sources, not live pages:** pages change (the Luma page of Hackathon São Paulo closed registration between 2026-12-03 and 2026-12-08), and an eval must give the same input every time. `today` is the capture date, 2026-12-08.
- **Texts are the collector's own extraction, whole:** the model sees what it would see in a real run, menus and page headers included (the Energisa header with today's date is the trap). People's names were replaced by `[nome]`/`[name]`.
- **Two groups:** `pages` are the 15 events checked by hand on 2026-12-03 (8 approve, 7 problems; the goal counts only these). `devpost` are 9 cases built from the dry run 2 search excerpts; they mainly test dates, because the schedule tables have no year.
- **Online events whose source does not say whether Brazil may join** expect `unsure`, with `approve` also accepted, since the admin opens the link before approving anyway.
- **Scoring uses the final recommendation** (after the quote checks) and only confirmed dates. A wrong date that passed the checks is reported apart: it is the mistake that would reach the site.
- **The eval calls the same `verifyEvent` as the collector,** so a prompt change is measured exactly as it will run.
- **What the site lists (decided by Nicolas on 2026-12-08):** open innovation challenges that take solutions from people or teams (e.g. InovaCAR) count, and so do events whose registration opens later (e.g. Hack The Path). The reviewer prompt says both.
- **First eval (2026-12-08, US$ 0.069 for 3 models x 24 cases):** no model approved a problem case and no wrong date passed the checks; all three got the Energisa trap right. Haiku 12/15 (100% quotes and dates, 6 s per case), GPT-6 Luna 12/15 (rejected InovaCAR), DeepSeek v4.1 Flash 13/15 (but 2 answers cut by the token limit, slowest and most expensive). Most misses were the two decisions above. **Haiku stays the reviewer.**
- **Second eval, Haiku only, with the new prompt (US$ 0.020):** goal met, 14/15 pages and 9/9 Devpost, 100% quotes and dates. InovaCAR and Hack The Path now approved; the one miss is Arbitrum (`unsure`: the page does not say people in Brazil may join), which Haiku had approved in the first run, so one run is not enough to call small differences.

## Claude Code setup (step 7)

- **`CLAUDE.md` stays short** (stack, commands, layout, rules); details live here and load only when needed.
- **Hooks are small Node scripts** in `.claude/hooks/` (no `jq` on this machine, and Node handles the spaces in the folder name). After every Edit/Write of a `backend/**/*.js` file, ESLint runs and its report goes back to Claude. Before every shell command, a guard blocks anything that mentions the key file (cat, type, Get-Content, copies); `.env.example` and `--env-file` stay allowed. The Read/Edit deny rules cover the file tools.
- **The guard is strict on purpose:** any shell command that names the key file is blocked, even an `echo` or a commit message. File edits (like this one) go through the Edit tool instead.
- **`/collect` and `/run-evals` can only be started by Nicolas** (`disable-model-invocation`), because both spend credits. `/collect` saves only after a second yes.
- **The real run reuses the dry run's search** (`--from-search=logs/search-....json`, asked for by Nicolas on 2026-12-09): it saves the same events Nicolas saw and pays only for the verification (about US$ 0.02 instead of another US$ 0.14 search). The saved candidates are validated again before any link is fetched, and the `CollectionRun` records which file was reused.
- **`/run-evals` defaults to Haiku only** (about US$ 0.02) and compares with the previous run through `npm run eval:compare`, a free script, so the comparison is the same every time.
- **MongoDB MCP server is read-only and pinned** (`mongodb-mcp-server@3.4.0`, `--readOnly`, telemetry off, local database only). It runs through `cmd /c npx` because this is native Windows. Claude Code asks for approval the first time it loads.
- **The first MCP start can time out** (30 s) while `npx` downloads the package. Once it is cached, reconnecting with `/mcp` works.

## API (second delivery)

- **Back end first:** the collector and the API come before the front end, which made more sense to Nicolas. `docs/rubric.md` is the checklist for every step.
- **The hackathon list is public** (`GET /api/hackathons`, approved events only, read-only), decided by Nicolas on 2026-12-18. The rubric asks for authorization on every route except `/signin` and `/signup`, but the site's home page (`/`, which must stay public) must show the events, and here they come from our database, not from an outside API.
- **The rubric's "saved data" are favorites:** a user saves a hackathon (`POST`), lists their saved ones (`GET`) and deletes one by `_id` (`DELETE`, 403 for another user's favorite, 409 for one already saved).
- **Admin routes are extra:** they list the pending events and approve or reject them, and answer 403 to users without the `admin` role. The `/admin` page comes with the front end; until then the routes are the way to approve.
- **No `eslint-disable` comments anywhere** (the rubric forbids them, and `npx eslint .` checks the collector too). The eval budget is now a closure with `add`/`isSpent`, so no function changes its parameter; the `javascript:` test URL is built from parts.
- **`start` and `dev` come with `app.js` in step 2:** a `dev` script pointing to a missing file is one of the blocking ("Must work") items.
- **dotenv loads `backend/.env`, not Node's `--env-file`:** the Node flag stops with an error when the file is missing, and a reviewer has no `.env`. dotenv skips a missing file, and `utils/config.js` falls back to local defaults (empty values count as missing). In production, a missing `DB_URL` or `JWT_SECRET` stops the API at startup.
- **`npm run dev` uses `node --watch`** instead of nodemon: it is built into Node and restarts on any change to a required file, with one dependency less.
- **Locally the API connects to MongoDB before it listens.** If the database is down it prints a short message (never `DB_URL`, which holds the password in production) and exits with code 1, instead of answering 500 to every request.
- **Error classes:** one file each, because airbnb-base allows one class per file. They all extend `HttpError`, which is how the central handler knows a message is safe to show. Database and Node.js errors get our own message; anything unknown is a generic 500.
- **Every unknown path is a JSON 404,** inside `/api` or not, so a reviewer never sees Express's HTML error page.
- **Logs:** `backend/request.log` and `backend/error.log`, one JSON line each, without headers or bodies (they carry the token and passwords). The error log keeps name, status, code and stack, since the library's default labels every error "uncaughtException".
- **Rate limit:** 100 requests per IP every 15 minutes. **Left for the deploy:** CORS limited to the site's origin (today any origin is allowed).
- **Deploy on Vercel** (decided by Nicolas on 2026-12-18, instead of a virtual machine with nginx): a Vercel project with Root Directory `backend` and MongoDB Atlas. `docs/rubric.md` keeps the rubric's text and has a "Deploy on Vercel" table with how each item is met; two differ from the text (no `.env` file on Vercel, and logs in the console instead of files). Nicolas accepted both on 2026-12-18.
- **Vercel imports `app.js` and never calls `start()`**, so the database connects on the first request that needs it (`middlewares/requireDatabase.js`, before every route from step 3 on). A failed connection is not cached, so the next request tries again; `attachDatabasePool` with `maxIdleTimeMS` closes idle connections before Vercel suspends the instance. Locally `start()` uses the same `connectDatabase()`.
- **On Vercel the development defaults are never used,** whatever `NODE_ENV` says: `VERCEL=1` counts as production. The development JWT secret is in the code, so a deploy without its own `DB_URL` and `JWT_SECRET` stops with "Missing in production" (visible in the Logs tab) instead of signing tokens with a public key.
- **On Vercel (`VERCEL=1`, set by Vercel) the logs go to the console,** because the filesystem is read-only and creating `request.log` would crash the function. They show in the project's Logs tab.
- **`trust proxy` is set to one hop on Vercel only:** Vercel overwrites `X-Forwarded-For` with the client's IP (anti-spoofing), so `req.ip` becomes the client and the rate limit counts each user apart. Locally there is no proxy, and trusting the header would let anyone fake their IP.
- **The rate limit count lives in each Vercel instance's memory,** so it is approximate when several instances run. The rubric asks only that a limiter is configured; a shared store (Redis) is not worth it for this project.
- **Atlas must accept connections from any IP** (`0.0.0.0/0` in Network Access), because Vercel functions have no fixed IP. The database user and password are what protect it.
- **API tests run the real app on a free port with the built-in `fetch`** (no supertest); the step 2 tests need no database. The rate limit test has its own file, because each test file runs in its own process and keeps its own request count.
- **`npm audit`: 4 moderate issues in `css-what`, used by cheerio,** so only the collector is affected, and it uses fixed selectors. The suggested fix would downgrade cheerio to 0.22, so it was not applied.
- **Users (step 3):**
  - **Every `/api` route needs a login by default.** `routes/index.js` lists the public routes first (`/signup`, `/signin`, and `GET /hackathons` in step 5), then `api.use(validateAuthHeader, auth)` protects everything below, routes added later included. Without a token an unknown `/api` path is a 401, not a 404.
  - **Validation errors:** a missing or malformed `Authorization` header is a 401 (not logged in). A bad body is a 400 whose message names the fields (`Dados inválidos: email, password`). Unknown fields are refused, so nobody can send `role: "admin"` at signup.
  - **Passwords:** at least 8 characters and at most 72 (bcrypt ignores the rest), hashed with bcrypt cost 10, `select: false` in the model. `toJSON` sends a fixed list of fields (`_id`, `email`, `name`, `role`), so a hash or a field added later never reaches the client.
  - **Email:** saved in lowercase and trimmed, with a unique index; signin finds the user whatever the case. A wrong password and an unknown email get the same 401 message.
  - **JWT:** the payload is only `{ _id }`, the algorithm is fixed to HS256 when verifying, and a token lasts 7 days. An expired token gets its own message, so the site can say the session ended. The admin check (step 5) will read the role from the database, not from the token, so a role change applies at once.
  - **celebrate 16** is an ES module, loaded with `require()`, which Node supports from 22.12, so `engines` is now `>=22.12` (helmet 9 already needed 22). It uses the same Joi 18 as the collector. *Replaced on 2026-12-29: see "Deploy" below.*
  - **Model names are lowercase** (`user`, `favorite`), like the collector's `hackathon` and `collectionRun`; the collections are still `users` and `favorites`.
  - **Tests with a database:** each test file uses its own `hackathons-test-<name>` database (files run in parallel), set on its first line before the config loads. `tests/helpers/testDatabase.js` refuses any other database name, empties the collections first, and reports the tests as skipped when MongoDB is not running.
- **Favorites (step 4):**
  - **Only approved hackathons can be saved** (decided by Nicolas on 2026-12-18). A pending, rejected or unknown id gets the same 404, so an id does not reveal that a pending event exists.
  - **A favorite stores only the owner and the hackathon id.** The list brings the event's public fields (`PUBLIC_HACKATHON_FIELDS` in `utils/constants.js`, shared with the public list of step 5), never the status, the AI review, the quotes or the duplicate key. An edit the admin makes to an event shows in every favorite.
  - **A favorite whose hackathon is no longer approved is left out of the list** (the admin can reject an event later). It stays in the database, so if the event is approved again the favorite shows again.
  - **Status codes:** 409 for a second save (unique index on owner + hackathon), 403 for deleting another user's favorite (it stays), 404 for one that does not exist, 400 for an id that is not an ObjectId (the body's `hackathonId` and the URL's `favoriteId` are both validated). The owner always comes from the token: an `owner` field in the body is refused.
  - **`requireDatabase` sits in each route, right after the validation** (`routes/users.js` too), so an invalid request is answered without opening a database connection.
  - **Newest first, with `_id` as the tie-breaker:** two favorites saved in the same millisecond would otherwise come in any order.
- **Hackathons and admin (step 5, decided by Nicolas on 2026-12-18):**
  - **`GET /api/hackathons` is public** and lists approved events, with only `PUBLIC_HACKATHON_FIELDS`. Until 2026-12-23 it left out ended events; now it lists them too, for the site's "Finalizado" filter (see "Front end"). Order: coming and ongoing events by their next date, then events with no date, then ended ones, the most recent first. An event has ended when its last known date (the end, or else the start, or else the registration deadline) is before today; "today" is São Paulo time, so an event that ends today is still on.
  - **The next date that matters** is the registration deadline while it is open, then the start, then the end; ties by name. Sorted in code, not in MongoDB: a few hundred events at most, and the rule reads more clearly as a function.
  - **No filters or pages in the API:** the site filters and sorts the list itself (see "Front end"). Pages can come when the list grows.
  - **Nobody becomes admin through the API:** `npm run make-admin -- <email>` changes the role in the database in `DB_URL`, so it also works on Atlas after the deploy. It prints the database name and host (never `DB_URL`, which holds the password).
  - **`requireAdmin` reads the role from the database on every request,** so a promotion or demotion works at once with the same token. A non-admin gets 403 (`ADMIN_ONLY`); a token whose user was deleted gets 401. On the admin routes the role check comes before the validation, so a non-admin learns nothing about what they accept.
  - **`GET /api/admin/hackathons?status=pending`** (the default; also `approved` or `rejected`) returns everything, newest first: the AI review with its quotes, the suggested changes, and the possible duplicate's name, link and status.
  - **`PATCH /api/admin/hackathons/:hackathonId`** approves or rejects (with an optional `rejectionReason`, only allowed when rejecting) and can fix the public fields in the same request; `null` clears a field. Dates and the link go through the collector's own checks (`collector/rules.js`), and `runValidators` applies the model's rules too. The AI review, `dedupeKey` and the collector's fields cannot be changed. Rejecting sets `rejectedBy: "admin"`; approving clears the rejection.
  - **`dedupeKey` is kept when the admin renames an event:** it is only the last guard against a second copy, and the collector's duplicate check compares the stored name and link.
  - **Left for the `/admin` page:** accepting a suggested change with one click.
  - **celebrate 16 writes validated values with `Object.defineProperty`,** so query validation works with Express 5, where `req.query` cannot be assigned.
  - **Test helpers:** `tests/helpers/api.js` starts the app and returns a small `/api` client, shared by all the API test files.
- **Rubric review (step 6, 2026-12-18):** a subagent checked every item of `docs/rubric.md`. It ran the lint, the tests, both scripts and about 60 real requests, and changed nothing. 24 of 28 items passed as they were.
  - **Every body schema is `.required()`:** when a request has no JSON body (none at all, `text/plain`, which is Postman's default for raw, or a form), Express 5 leaves `req.body` undefined. celebrate let that through to the controller, which answered 500. It is now a 400 "Dados inválidos". The rubric says a request that fails validation never reaches the controller.
  - **An unknown email goes through bcrypt too:** it used to skip bcrypt and answer in about half the time of a wrong password, so the time told which emails have accounts. The hash it is compared with is made once, with `PASSWORD_SALT_ROUNDS`, so both cases cost the same. Its password opens nothing, because there is no account.
  - **`README.md` is in Portuguese,** like the previous project's. It covers how to run the API (Node 22.12 or newer, no `.env` in development), the routes and status codes, why the hackathon list is public, and the two Vercel differences. The domain is filled in after the deploy.
  - **The style rules turned off in `.eslintrc` stay off:** `quotes`, `max-len` and the others came from `web_project_api_full`, and Nicolas does not mind them (2026-12-18).
  - **Left for later:**
    - limiting CORS, at the deploy;
    - the tests write to the real log files (ignored by git, about 200 KB a run);
    - the API imports its date and link checks from `collector/rules.js`.
  - **Questions where the rubric and the project differ, answered by Nicolas on 2026-12-18:**
    - the hackathon list stays public;
    - the JWT secret stays in Vercel's Environment Variables, and the logs go to the console there;
    - the front end uses the current React Router, not the older v5 API.

## Front end (third delivery)

- **The deploy waits until the end** (decided by Nicolas on 2026-12-23), together with the front end. A pull request and a deployed app are blocking front-end items, so the GitHub repository and the deploy are part of that delivery.
- **The current React Router, not v5** (decided by Nicolas on 2026-12-18; see `docs/rubric.md`).
- **The design is made by Nicolas in Claude Design**, from a prompt that lists every screen the rubric needs (popups, "Entrar"/"Sair", the protected page, the admin page), real data from the 12 collected events, and what the code can do (React and plain CSS, no component libraries).
- **The design (received 2026-12-23, "B refinada · 1280"):** home page only, desktop at 1280 px. Answers by Nicolas the same day:
  - **The site is called Hackazuca**, with the logo from the design (a light bulb in Brazil's colors). Colors `#14369C` (blue), `#E6ECFB` (light blue), `#1B1B1F` (text); Fraunces for headings and Inter for text (both under the SIL Open Font License, served with the site, not loaded from Google).
  - **Filters and sorting in the browser,** from the dates and the format; the API does not filter. Situação (Inscrições abertas, Em breve, Encerrado, Finalizado), Duração and Formato stay. **"Quem pode" is left out for now:** `eligibility` is free text ("estudantes de 13 a 18 anos") and cannot be sorted into "Ensino médio", "16+" and "18+" reliably; the card still shows that text.
  - **"Finalizado" stays:** an event whose dates have passed is still listed, shown as finished. So the public list now returns ended events too (step 0d).
  - **No summary on the card** ("não precisa"). It stays in the data and the admin sees it.
  - **The screens the design lacks** (signin and signup popups, the header after login, `/favoritos`, `/admin`) are made by Claude in the same style; Nicolas adjusts them after seeing them.
  - **The layout adapts to phones,** though the rubric does not ask for it: filters above the list, the card's columns stacked.
  - **The footer's "Como conferimos os eventos" link gets a short page** about the AI collection and the manual review.
  - **The admin page comes after the list and the favorites** (decided by Nicolas). So the list has data while it is built, **Nicolas approved all 12 saved events** ("pode aprovar todos por enquanto, depois eu removo se precisar"). Claude applied it to the local database with the same change as the admin route (`status: approved`, `rejectedBy` and `rejectionReason` null). Worth a look later in `/admin`: TICNES AI (recommended reject), MACHINE AGE and Maratona UFRGS (`unsure`), and InnovArt, whose dates (2026-08-23 to 2027-01-02 for a one-day event, from a listing page) look wrong.
- **Base (step 1, 2026-12-23):**
  - **React Router 8 from the `react-router` package.** Since v7 `react-router-dom` only re-exports it, and v8 has no `react-router-dom` at all. It still has the declarative API the rubric names (`BrowserRouter`, `Routes`, `Route`, `Navigate`, `useNavigate`, `Link`). It needs Node 22.22, so the front end asks for 22.22 and the README says so; the API alone still runs on 22.12.
  - **Same layout as Nicolas's previous project** (`web_project_api_full/frontend`): `src/components/<Name>/<Name>.jsx`, `src/blocks/` for BEM CSS imported by `src/index.css`, `src/vendor/` (normalize.css, fonts), `src/utils/config.js` for the constants (`API_URL`, `PATHS`). No React Compiler and no oxlint: plain `@vitejs/plugin-react` and ESLint (recommended rules, React hooks, react-refresh), with `noInlineConfig` so any `eslint-disable` comment is reported.
  - **`VITE_API_URL` is required by `npm run build`** (the address ends in `/api`), so a published site never calls localhost by mistake. In development the site calls `http://localhost:3000/api`; the API's CORS is open until the deploy.
  - **Fonts:** of the 13 files Google Fonts split the design's fonts into, only the 6 Latin ones are kept (Portuguese needs nothing else), with their license file. Inter is variable, so one file covers 400 to 700.
  - **`docs/design/home-desktop.html`** is the export without its script tags: they need files that were not kept, and one carried a Claude Design id that has no place in a public repository.
  - **`frontend/vercel.json` sends every path to `index.html`,** so `/favoritos` opened directly or reloaded works on Vercel, as in the previous project.
  - **The lint hook (`.claude/hooks/lint.js`) now covers `frontend/` too** (`.js` and `.jsx`, with the front end's own ESLint).
  - **Pages so far:** `/`, `/favoritos` and `/como-conferimos` show only their titles; any other address goes to `/`. The header has the logo and an "Entrar" button with no action yet; the footer has the year and the link to `/como-conferimos`.
- **Look (step 2, 2026-12-27):**
  - **Measures from the design at 1280 px.** On wider screens the content stays 1168 px wide and centered while the colored bands go edge to edge (`--side-padding` in `src/index.css`); 32 px of side space up to 1023 px, 20 px up to 599 px.
  - **Blocks:** `header`, `content` (the `<main>` of each page, which pushes the footer down), `hero` (its own component, `Hero.jsx`), `catalog` (the home list: title across the top, filters and cards below, one column up to 1023 px), `article` (pages of text) and `footer`. Media queries sit in each block's file.
  - **The catalog's filter and card columns are empty** until step 4; `/favoritos` shows only its title until step 5.
  - **"Como conferimos os eventos"** describes the real process: AI search, the page read by a second AI that must quote its sources, the quote check in code, Devpost read only through search excerpts, approval by a person, duplicates recognized, and a reminder to confirm on the event's site. It promises no collection frequency, since collections are run by hand.
  - **Favicon:** the bulb cropped from the logo, 128 × 128 (`public/favicon.png`).
  - **`npm run dev` opens the browser** (`vite --open`), asked by Nicolas, as in his previous project.
  - **Checked with screenshots** from headless Chrome at 1280 and 1920 px, and in 375 and 320 px frames (headless Chrome will not make a window narrower than about 500 px).
- **Login (step 3, 2026-12-27):**
  - **Every API call is in `src/utils/api.js`** (`signUp`, `signIn`, `getCurrentUser`), all through one `fetch` helper whose first `then()` returns `res.json()`. A failure rejects with an `ApiError` carrying the API's own Portuguese message (`{ message }`), or our network message when the server cannot be reached (status 0). Every chain in `App` ends in `catch()`.
  - **Signup logs the user in:** the API answers a signup with the user only, without a token, so `App` signs in right after with the same email and password. Both end the same way: save the token, load `/users/me`, close the popup.
  - **The saved token counts only after `/users/me` accepts it.** While it is checked, the header shows neither "Entrar" nor "Sair" (no flash of the wrong one) and `ProtectedRoute` shows nothing (a logged-in user who reloads `/favoritos` is not sent away). A 401 or 404 removes the token and says the session ended; any other failure (server down) keeps it for the next visit and shows the message.
  - **The protected page:** a logged-out user who opens `/favoritos` goes to `/` with the signin popup open, and after signing in goes back to `/favoritos`. The page they came from travels in the router's location state (`signinFrom`), not in another `App` state; closing the popup clears it and leaves the user on `/`.
  - **`<BrowserRouter useTransitions={false}>`:** by default React Router 8 applies page changes inside `React.startTransition`, after other state changes. "Sair" on `/favoritos` then showed that page without a user for a moment, and `ProtectedRoute` opened the signin popup on `/`. The site has no lazy-loaded pages, so transitions gave it nothing. Found by the end-to-end check below.
  - **Client-side validation** with the API's own limits (name 2–30 characters, password 8–72 at signup and at most 72 at signin, an email with a dot in the domain), in `src/utils/validation.js` and the `useFormValidation` hook. A field's message shows only after the user leaves it, so typing is not interrupted; the submit button stays disabled until the form is valid. The space for a message is kept, so the form does not jump.
  - **The popup** closes with the X, Escape or a click outside (on `mousedown`, so selecting text and releasing outside does not close it). Its Escape listener is added when it opens and removed when it closes. The first field gets the focus, and the focus goes back to the button that opened it.
  - **A notice at the bottom of the screen** (`Notice`) shows failures that have no form, such as the saved login that could not be checked.
  - **Header after login:** "Olá, <name>", a "Favoritos" link (bold on its page) and "Sair". On phones the greeting is hidden so the header fits 320 px.
  - **Checked end to end** (31 checks, puppeteer and headless Chrome, scratch files outside the repo) against the built site and the real API on a throwaway database (`hackathons-e2e`, dropped afterwards): the popups and their validation, signup, a reload keeping the login with one `/users/me` call, "Sair" on `/favoritos`, the protected page and the way back after signin, the API's messages for a wrong password and an email already used, a broken saved token, the network message with no server, 320 px without horizontal scroll, and no JavaScript errors.
- **Hackathon list (step 4, 2026-12-27):**
  - **`App` loads the list once** (`getHackathons`, the rubric wants every API call described in `App`) and the home page's `Catalog` filters and sorts it in the browser. A failure shows the API's message with a "Tentar de novo" button; while loading, a short message.
  - **The rules are pure functions in `src/utils/hackathons.js`,** with the option lists and Portuguese names in `config.js`. "Today" is São Paulo's date, as in the API. Dates stay `YYYY-MM-DD` strings and are formatted by hand ("12 jan", "12/01/2027"), never through `Date`.
  - **Situação, from the dates:** "Finalizado" when the last day of the event has passed (the same last date the API uses to put ended events at the end); "Em breve" when registration opens later; "Encerrado" when registration is over but the event is not (without a deadline, registration is taken to close when the event starts); otherwise "Inscrições abertas". An event with no dates at all has no situation ("Situação não informada") and shows only under "Todos".
  - **Duração counts the first and the last day.** Three ranges that do not overlap: "Até 7 dias" (1 to 7 days), "1–4 semanas" (8 to 30) and "Mais de 1 mês" (31 or more). An event with both dates fits exactly one: its card shows that range, and only that filter lists it. Nicolas chose these on 2026-12-29; before, four ranges overlapped ("Até 3 dias", "Até 1 semana", "Até 1 mês" up to 31 days, "Mais de 1 mês"), and the card showed the shortest one that fit. Without both event dates the duration is unknown: the card says so and no duration filter lists it.
  - **Formato is exact:** "Online" does not list hybrid events. An event without a format shows only under "Todos".
  - **Sorting:** "Prazo de inscrição" (the default, as in the design), "Data do evento", "Duração (menor primeiro)", "Nome (A–Z)". Missing values go after the known ones and names break ties. Except for the name order, ended events always go last, the most recent first; by deadline, events whose registration is over come after the open and upcoming ones.
  - **The card** shows the date that matters now ("Inscrições até", "Inscrições abrem em", "Começa em", "Terminou em"…), the place, the title and organizer, three tags (situation, duration, format; dashed when unknown), the topics in Portuguese, and the event dates, "Quem pode" (the `eligibility` text) and "Premiação" when known. No summary, as decided. The link opens the event's site in another tab. The design's tags were buttons; here they are plain labels, since the filters are in the column beside them.
  - **Filters are radio buttons shown as pills** (one choice per group, arrow keys move within a group), in `<fieldset>`s with a `<legend>`. The count ("Mostrando 8 de 15 hackathons") is read out by screen readers when it changes; "Limpar filtros" shows only when something is filtered.
  - **The card's layout follows its own width** (CSS container queries on each list item): three columns when wide, two from 759 px (between 1024 and about 1200 px of screen the list column is that narrow), one from 479 px, with each label above its text. The date column is 146 px, since "28 mar" in the 40 px heading font takes 143 px.
  - **Checked** with node's test runner on hand-made events (status, duration, ranges, filters, main date, formatting, the four orders; two deliberate bugs were caught), and end to end (54 checks) against the built site and the API on a throwaway database with the 12 approved events copied and 3 made up (one "Encerrado", one "Finalizado", one with no dates; dropped afterwards): counts for every filter, combined filters, the empty result and "Limpar filtros", the keyboard, the four orders, card contents, 2 and 3 columns, no horizontal scroll at 768, 390 and 320 px, the API down, and no console errors. The step 3 login check still passes (31 of 31). The scripts are scratch files outside the repository; the front end has no test runner yet.
- **Favorites (step 5, 2026-12-28):**
  - **`App` loads the user's favorites each time someone logs in** (signin, signup, or a saved token accepted), in an effect that depends on `currentUser`; an answer that arrives after a signout is ignored. Signout empties the list. While it loads, `/favoritos` says so; if it fails, the API's message and "Tentar de novo".
  - **"Favoritar" on every card** (home and `/favoritos`): a toggle button (`aria-pressed`) that turns into "Favoritado" with a filled star. Logged out, it opens the signin popup (the event is not saved after signing in; a second click does it). The API is asked first and the card changes when it answers, not before.
  - **A second click waits** for the first answer. The handler checks a ref, not the state: two quick clicks can both arrive before React draws again, and the first version sent two requests (the end-to-end check caught it). The card shows the wait with `aria-disabled`, not `disabled`, so the keyboard focus stays on the button.
  - **Another tab:** saving an event that is already saved (409) reloads the list instead of showing an error; removing one that is already gone (404) just takes it off. Any other failure shows its message in the notice at the bottom.
  - **`/favoritos`** lists the saved events with the same card, in the home page's default order (nearest deadline first, ended last), with "Você salvou N hackathons." (read out when it changes). Removing one there takes its card away. With none saved it says so and links to the home page.
  - **Shared blocks:** `cards` (the list, each item the "card" container) and `message` (loading, error, empty, with a button or link) now serve both pages; `HackathonList` renders the list.
  - **Checked end to end** (36 checks) against the built site and the API on a throwaway database (the 12 approved events, 3 made up, and a pending one, which is not listed): logged out, the button opens the popup and focus comes back to it; saving and removing, one request per double click; a reload keeps them; `/favoritos` order, count and removal; the 409 and 404 cases from another tab; a failed save and a failed list with "Tentar de novo"; the empty page; signout and signin again; 390 and 320 px; no console errors. The step 3 (31) and step 4 (54) checks still pass. The throwaway database was dropped; the real one still has no favorites.
- **Admin page (step 6, 2026-12-28):**
  - **`/admin` is for admins only:** `ProtectedRoute` takes `adminOnly`. Logged out, the page sends the user to signin as `/favoritos` does, then back to the same tab (the way back now keeps `?status=`). A logged-in user who is not an admin goes to `/` (the API answers 403 anyway). The header shows "Revisão" before "Favoritos" for an admin only. That link does not fit beside the logo on phones, so the header wraps to two lines below 600 px (only an admin's header gets that long).
  - **One tab per status, kept in the address** (`/admin?status=pending|approved|rejected`; missing or unknown means pending), so a tab can be reloaded or linked. `App` loads the open tab's events in an effect, like the favorites, and ignores an answer for a tab that is no longer open. While loading, a message; on failure, the API's message and "Tentar de novo"; with nothing, the tab's own empty text.
  - **Each event (`ReviewItem`) shows what the decision needs:**
    - when it was found and the link's site;
    - the reviewer AI's verdict (blue to approve, red to reject, amber unsure), its reason, what it read (page, search excerpts or nothing) and the model;
    - why it was rejected (by the collection's rule or in review, with the reason);
    - a possible duplicate, linked, with its status;
    - dates a later collection found changed, each with its quote and "Aplicar";
    - a table of the 14 fields next to the quotes that support them. A quote the code did not find in the source is flagged. When the AI read a different value from the saved one, the table says so. The summary is marked as written by the AI. The table is open for pending events and closed in the other tabs.
  - **Actions by status:** pending gets Aprovar, Rejeitar and Corrigir dados; approved gets Rejeitar and Corrigir dados; rejected gets "Aprovar mesmo assim" and Corrigir dados. Approving is one click (it can be undone from the Aprovados tab). "Rejeitar" opens a form with an optional reason (at most 500 characters; an empty reason is left out, since the API refuses empty text). An event whose status changes leaves the tab, and the notice at the bottom says what happened.
  - **Corrections (`ReviewEditForm`)** start from the stored values and send only the fields that changed. Text is trimmed and an emptied field becomes `null`. The status stays as it is.
    - The fields: name and link (required), organization, format (select), city, state, "Quem pode", the 4 dates (date inputs), topics (16 checkboxes; up to 3, in the order they were checked, which the cards follow), prize and summary.
    - The form checks the API's limits in the browser. An end date before its start shows under the end date as soon as it is picked. "Salvar correções" stays disabled while the form is invalid or nothing changed.
    - The API still has the last word: a private link such as `https://192.168.0.10/` passes the browser's check, and the API's 400 message shows in the form.
  - **Saving** goes through `App` (`reviewHackathon` in `api.js`, a `PATCH`). The item shows its own wait and its own error, and a ref stops a double click from sending twice, as with the favorites. The `PATCH` answer has the possible duplicate as a bare id, so the list keeps the one it loaded, with its name. When an approved event is involved, the home list loads again. The admin's own favorites load again only when they can change: the event is one of them, or a rejected event comes back. This saves requests, because the API allows 100 per 15 minutes per IP and each decision already costs one or two.
  - **Focus:** an opened form focuses its first field, and closing it (Cancelar or saved) puts the focus back on the button that opened it.
  - **Reused pieces:** `FormField` takes `as="textarea"` or `as="select"`; `useFormValidation` gained `setFieldValue` (for the topic checkboxes); the `form` block gained rows, groups, hints and checkboxes; new blocks `admin` and `review`; a warning color (`--color-warning`). The rules are pure functions in `src/utils/review.js` and `validation.js`.
  - **The API cannot dismiss a suggested date** without applying it: a suggestion stays listed until the stored date matches it. Nicolas chose to leave it so for now (2026-12-28); an "Ignorar" button would need the review route to accept removing a suggestion.
  - **Nicolas has the admin role** in the local database (`npm run make-admin -- <email>` in `backend/`, after signing up on the site); the same command gives it on Atlas after the deploy.
  - **Checked end to end** (79 checks) against the built site and the API on a throwaway database. It held the 12 approved events copied, plus made-up pending events (AI says approve, unsure with an unconfirmed quote and a possible duplicate, AI says reject, no review), an approved one with an open and an applied suggestion, and two rejected ones (by rule and in review). The checks covered:
    - access (logged out, a user, an admin, the way back to the tab) and the tabs by address;
    - the verdicts, warnings and table;
    - approving (one `PATCH` per double click, the notice, the home list), rejecting with and without a reason, and approving a rejected event;
    - "Aplicar";
    - every form message, the exact `PATCH` body, a network failure and the API's 400;
    - a rejected favorite leaving the favorites and the home list and coming back when approved again;
    - a failed tab load with "Tentar de novo", the empty tab;
    - 390 and 320 px with a form open, without horizontal scroll;
    - signout.
    The only console errors were the 3 requests the test makes fail. The step 3 (31), 4 (54) and 5 (36) checks still pass.
  - **Two lessons for the test setup** (scratch files, not the code): dropping the test database while the test API runs removes the unique indexes Mongoose built at startup (two users got the same email), so the seed empties the collections instead. Several test runs against one API server hit its rate limit (429), so each run gets a fresh server.
- **Review against the front-end requirements (step 7, 2026-12-28):** a subagent checked every front-end item of `docs/rubric.md` against the code, and ran the lint and a production build. No blocking item fails, and the pull request and the deploy are still to come. Nicolas chose to fix the bugs, the style points and the README:
  - **Bugs:**
    - The favorites and the home list now clear their error after a good load. Before, only "Tentar de novo" cleared it, so a reload after a 409 or a review left an old error over a good list.
    - A failed favorites load also shows in the notice: on the home page every star would otherwise look unsaved, with no word why.
    - The answer to the saved-token check is ignored when the saved token has changed meanwhile. Someone who signed in during a slow check was otherwise logged out by the old token's 401.
    - While "Corrigir dados" is open, "Aprovar" and "Aplicar" wait (disabled): saving either closed the form and lost its unsaved edits.
    - `FormField` keeps the error message out of the `<label>` (a `div` with the label, the field and the message, linked by `htmlFor` and `aria-describedby`), so screen readers read it once instead of twice. It looks the same.
  - **Style:**
    - Functions start with a verb: `getLinkClassName`, `getFieldProps`, `getDayNumber`, `getSortValue` (in place of a constant holding functions), and `signIn`, `signUp` in `api.js`.
    - Variables that were adjectives or pronouns became nouns (`reviewedHackathon`, `savedFavorite`, `suggestedText`, `rejectionSource`, `hasOtherValue`, `singularText`, `pluralText`, `valueOrder`, `trimmedEmail`).
    - New constants in `config.js`: `POPUPS`, `ADMIN_ROLE`, `HTTP_STATUS` (401, 404, 409), `MILLISECONDS_PER_DAY`, `SORT_GROUPS`, `STATUS_TAG_MODIFIERS` and `REVIEW_FIELD_LABELS` (it was written twice), `REVIEW_OPTIONAL_TEXT_FIELDS`, and the repeated texts `retry`, `clearFilters` and `notInformed` in `MESSAGES`.
    - One `Message` component (a text, an optional "Tentar de novo", other actions as children) replaces the 10 copies of the message markup on the home page, `/favoritos` and `/admin`. The card's actions are now the article's `<footer>`.
  - **Left as they are:**
    - `evt`, `err` and `res` (the course's own code uses them).
    - The `HowWeCheck` name.
    - The popup as a `div` with `role="dialog"` rather than `<dialog>`.
    - The values that come from the API ("approved", "online"…) as plain strings: they are data.
    - `handleReview` in `App` returns its chain to `ReviewItem`, which ends it in `catch()` and shows the error on the event.
  - **README:** a section on the site (each page, who sees it, the popups, the saved login, how to see `/admin`, and that a local database starts empty), and the front end's folders.
  - **Checked again:** admin 81 checks (new: "Aplicar" waits while editing; the label holds only the field's name), login 31, list 54, favorites 36, the date unit tests 7; lint and build clean. The test seeds now copy all 12 stored events as approved: Nicolas rejected TICNES in `/admin` on 2026-12-28, and the tests were written for the 12.
- **No images:** the events have only text. A page's `og:image` was left out: Devpost pages are never downloaded, many images are generic logos, and showing them means loading another site's art from its server or copying it.
- **Topics, summary and prize (step 0, decided by Nicolas on 2026-12-23):** the reviewer AI already reads the whole source, so asking for these costs little more.
  - **Topics:** up to 3 from a fixed list of 16 (`HACKATHON_TOPICS` in `utils/constants.js`, shared by the AI's schema, the model and the admin's edits), main topic first. They are stored in English like the formats; the site shows Portuguese names. Each topic needs a quote found in the source; an unconfirmed one is left out. A fixed list makes a topic filter possible later.
  - **Summary:** one or two sentences in Portuguese written by the AI, not a quote, so there is nothing to check. The admin reads it before approving and can fix it.
  - **Prize:** a few words in Portuguese with the amounts as the source writes them, confirmed by a quote like the other fields; without one it stays empty.
  - **An unconfirmed topic or prize does not turn approve into unsure** (any other unconfirmed field still does). They describe the event but do not decide whether it is listed, and a good event should not become `unsure` because of a badly quoted prize. The admin's note still lists them as not confirmed.
  - **All three are public fields** (`PUBLIC_HACKATHON_FIELDS`). The admin can fix them in the same `PATCH`; `[]` and `null` clear them.
  - **The evals do not score them** (`cases.json` has no answer key for them); the results keep them in `details`, to be read by hand.
  - **First eval with them (2026-12-23, Haiku, US$ 0.0253, up from 0.0201 because the prompt and the answer are longer):**
    - Recommendations and dates did not change: pages 14/15 (`arbitrum` is still `unsure`), Devpost 9/9, no problem case approved, no wrong date. Only `cloud9` changed (`unsure` to `approve`, both accepted): run-to-run variation.
    - Topics and prizes read well. When the page gives no theme the list stays empty (Hack The Path).
    - 6 of 20 summaries broke the rule: they said who may take part ("Estudantes constroem…"), the format ("de forma online"), or talked about the source ("O tema do desafio não é informado na página", "A página indica…"); one was generic (DeveloperWeek). Nicolas chose to tighten the rule before filling in the 12 saved events, rather than fixing each summary by hand in `/admin`.
  - **Tighter summary rule (second eval, 2026-12-23, US$ 0.0264):** start with what is done, not with who does it; no format or number of places either; never write about the source ("a página", "o trecho"); empty when the source only says it is a hackathon. The prize rule also asks for no remarks about what the source leaves out.
    - Recommendations and dates the same as run 1 (pages 14/15, Devpost 9/9, no problem case approved, no wrong date); `cloud9` flipped back to `unsure`, as it does from run to run.
    - 5 of the 6 broken summaries were fixed (CNCF, Ibracon, AICD, Hack The Path, and DeveloperWeek is now empty) and no good one got worse. DIBB still names who takes part and how to register. Summaries are free text, so the admin will still fix one now and then.
    - The prize remark did not go away (Ibracon "sem valores informados", GNEC "(valores não informados)"); the line stays, since it did no harm.
  - **Filling in the 12 events saved before (2026-12-23, `npm run backfill`, `scripts/backfillDetails.js`):**
    - Two steps, so what Nicolas reads is what gets written. `--from-search=<saved search>` reads every source again (pages; the saved excerpts for Devpost, never fetched), asks the reviewer, writes nothing and saves a plan to `logs/`. `--apply=<plan>` writes that plan with no AI call. A dry run followed by a real run would have paid twice and saved summaries nobody had read, since the AI answers a little differently every time.
    - It writes only topics, summary, prize and their evidence, and only to pending or approved events that have no `summary` field yet (saved before the change). Status, dates, the recommendation and the reason are never touched; an existing summary (the admin's) is never overwritten; a second `--apply` changes nothing.
    - Result: 12 of 12 filled in with the 2026-12-09 search, US$ 0.0175, every topic and prize quote confirmed, no summary broke the rule. All 12 are still `pending` with their stored recommendations.
    - For the admin: MACHINE AGE is stored as `unsure`, but the reviewer would now say approve (not changed). TICNES AI (recommended reject) has a European Portuguese source: its prize says "propinas" (tuition there, bribes in Brazil) and its summary "utilizador". Hack The Path's summary says "judges".

## Deploy (third delivery)

- **GitHub repository** (2026-12-28): `https://github.com/NicolasSG/hackazuca`, created by Nicolas. Everything is pushed to `main`.
  - **No pull request:** Nicolas chose to leave it out ("vamos ignorar essa parte do PR"), although `docs/rubric.md` lists a pull request among the blocking items. One can still be made from this repository if it is ever needed.
  - **Checked before the first push:** the whole history has no key, password or database address with credentials, and `backend/.env` was never committed (only `.env.example`, with empty values). The commits carry the same author email as Nicolas's earlier public repositories.
- **Vercel, two projects made by Nicolas** (2026-12-29):
  - **The API** at `https://hackazuca.vercel.app`: Root Directory `backend`, with `DB_URL` for MongoDB Atlas and `JWT_SECRET` for Production and Preview.
  - **The site** at `https://hackazuca-frontend.vercel.app`: Root Directory `frontend`, with `VITE_API_URL=https://hackazuca.vercel.app/api`. The site built and calls that address.
- **The first API deploy failed on every request** (`FUNCTION_INVOCATION_FAILED`).
  - The log said `ERR_REQUIRE_ESM`: `require()` of `celebrate/lib/index.js` from `middlewares/errorHandler.js`.
  - celebrate 16 is an ES module. Node 22.12+ can `require()` one, but Vercel's function loader (`/opt/rust/nodejs.js`, its own CommonJS loader) cannot.
  - The same error shows locally with `node --no-experimental-require-module`. celebrate was the only one of the 15 dependencies that failed that way.
- **The fix: Joi called directly in `middlewares/validation.js`,** in a small `validate(rules)` middleware. The schemas did not change.
  - **How it checks:** headers, params, query and body, in celebrate's order, with `abortEarly: false`. The checked value replaces the original with `Object.defineProperty`, because `req.query` cannot be assigned in Express 5. Headers are only checked.
  - **Failures:** a failure is a `RequestValidationError` (`errors/`, with the failed part and Joi's details). The error handler answers it as before: 401 for the Authorization header, otherwise 400 "Dados inválidos: <fields>".
  - **Why not celebrate 15:** it is the CommonJS version the previous project used, but it assigns `req.query`, which breaks query validation on Express 5 (the reason 16 was chosen).
  - **A test guards it:** `tests/vercel.test.js` now loads the app with `--no-experimental-require-module`, so any ES-module dependency fails in `npm test` before it fails on Vercel.
  - **Checked:** `npm test` 152 of 152, and the browser flows against the API (admin 81, login 31, list 54, favorites 36).
- **After the push the API loaded,** but every route that uses the database answered 500 after about 5 s (the 5 s server selection timeout): Atlas Network Access did not allow Vercel yet. It worked once Nicolas allowed `0.0.0.0/0`.
- **The 12 stored events were copied to Atlas** (2026-12-29) with a one-off script kept outside the repository. It asked for the target URL at run time (never in a command or in the chat), kept each `_id`, created the indexes first and only inserted missing events. Nicolas ran it; the published API lists the 11 approved ones, and TICNES is there as rejected.
  - **Local Node and `mongodb+srv://`:** on Nicolas's computer Node reads `127.0.0.1` as its DNS server (Windows uses `1.1.1.1`), so the SRV lookup fails with `querySrv ECONNREFUSED`. The script calls `dns.setServers(["1.1.1.1", "8.8.8.8"])`. Any local command that uses Atlas (`make-admin`) hits the same problem.
- **`README.md` has no mention of the course or the rubric** (Nicolas, 2026-12-29), and it has both addresses.
- **Admin on Atlas:** Nicolas signed up on the published site and gave his account the admin role directly in the Atlas database (2026-12-29), so `make-admin` was not needed there.
- **CORS only for the site** (2026-12-29): `cors({ origin: ALLOWED_ORIGINS })` in `app.js`, instead of `cors()` for any origin.
  - **`ALLOWED_ORIGINS`** is a comma-separated list in `utils/config.js`; spaces and trailing slashes are removed, since a browser's Origin never ends in `/`. In development it defaults to `http://localhost:5173`. In production it is required like `DB_URL` and `JWT_SECRET`: a deploy without it stops with "Missing in production: ALLOWED_ORIGINS" in the log, instead of a site that silently cannot call the API.
  - **On Vercel** the API project has `ALLOWED_ORIGINS=https://hackazuca-frontend.vercel.app`. The site's Preview deployments have other addresses and are blocked; add one to the list if it is ever needed.
  - **What it protects:** a browser on another site cannot read the API's answers. It does not stop curl or scripts (only browsers enforce CORS), and the login is a Bearer token in `localStorage`, not a cookie, so another site could not use a visitor's login anyway: the gain is small, but only the site is meant to call the API.
  - **Checked:** `npm test` 155 of 155 (the allowed origin gets the header and `Vary: Origin`, another origin gets none, the preflight before a request with a token, the config cases), and in a browser against a local API with `ALLOWED_ORIGINS=http://localhost:5180`: the login flow 31 of 31 on 5180, and the same build on 5182 shows the connection message with a CORS error in the console.
  - **Published:** the site's origin gets the header and the 11 events, another origin gets none, the preflight for `POST /favorites` answers 204, and requests without an Origin still work.
- **Done (2026-12-29):** Nicolas tested the published site (signing in, saving and removing favorites, `/favoritos`, `/admin` and a review action) and everything worked.

## After the deploy: cards and lines (2026-12-29)

Asked by Nicolas after the site was published; he chose each option below.
- **The same line above and below the blue band:** `.catalog` has `1px solid var(--color-border)` on top, as the header has below it (and the footer above it). The design had a 1.5px near-black line under the hero; Nicolas found the two lines looked different.
- **A heart, without the "Favoritar" text, in the card's top right corner:** only the blue icon (26px, filled when saved, a little bigger on hover), with no circle around it. Nicolas first had a round outlined star and asked for a heart without the circle. The button stays 44px for a finger and is absolutely placed (12px from the top, 14px from the right) so the icon lines up with the card's padding, in all three card sizes.
  - **Each size keeps that corner free:** wide, the right column is as tall as the card and puts the link at the bottom, under 56px of room; medium, the place and the title leave 48px on the right; narrow, the date does.
  - **Its name stays "Favoritar <event>"** and `aria-pressed` says whether it is saved (a toggle's name must not change); the `title` says "Favoritar" or "Remover dos favoritos" for the mouse.
- **An admin's pencil on the home page cards** (a round outlined button, bottom left corner, level with the bottom of the link; Nicolas moved it there from the bottom right): it opens the corrections form of `/admin` (`ReviewEditForm`) in a wide popup ("Editar evento", 760px), without the gray box it has on `/admin` (`isInPopup`).
  - **Placed by the card's grid, not absolutely:** the pencil is a child of the card (after the footer, so it stays last in the page order) and sits in the date's column. Wide, that column has a second row under the date that takes the rest of the card's height (`grid-template-rows: auto 1fr`; the text and the link take both rows), so a short card grows instead of putting the pencil over the year. Medium, it is in the link's row, under the date. Narrow (one column), it shares the link's row: `card_editable` gives the row 54px on the left.
  - **Only the home page passes `onEditClick`,** and the card shows the pencil only to an admin (`CurrentUserContext`): `/favoritos` has none.
  - **Saving** sends only the changed fields (`PATCH /admin/hackathons/:id`, the status stays). The home list and the favorites take the answer's public fields in place (`getPublicFields`, the names of `REVIEW_FIELDS`, which are the API's public fields), so nothing loads again; a notice says "Correções salvas". A failure stays in the form with the API's message. Sair closes the popup.
  - **A bug found on the way:** the popup kept the element that had the focus when its effect ran, to give the focus back on closing. The corrections form focuses its first field in its own effect, which runs first (a child's effects run before its parent's), so the popup kept that field and the focus was lost on closing. The popup now keeps the opener in a `useLayoutEffect`, which runs before every `useEffect` inside it.
- **Checked:** lint and build clean; a new browser flow, 44 of 44: the heart has no text and no outline and sits in the corner, no pencil logged out or for a user, a pencil on every home card for the admin and none on `/favoritos`, the popup (values filled in, focus on the name, Salvar waits for a change, Cancelar and Escape close it and the focus goes back to the pencil), a saved prize sends only that field, shows on the card without a reload and the event stays approved, a corrected favorite on `/favoritos`, a failed save keeps the popup open with the message, and at 1280, 1100, 768, 390 and 320px no text under the heart or the pencil, every pencil in the bottom left corner level with the link, and no horizontal scroll. The other flows still pass: favorites 36, list 53 (one fewer duration check: three ranges now), login 31, admin 81.

## Dark theme (2026-12-30)

Asked by Nicolas with the card changes. He chose to follow the system's theme on a first visit, and a light version of the current logo.
- **Colors:** `:root[data-theme="dark"]` in `index.css` gives the same variables dark values, so no block changed its rules. `color-scheme` follows the theme, so date pickers, selects and scrollbars turn dark too, and the root has the theme's background (seen before React draws the page). The last fixed colors became variables: the popup's overlay and shadow, the notice's shadow and its close button on hover. In the dark theme the popup gets a thin light ring, since a shadow does not show on a dark page; the notice stays inverted (light on the dark page).
- **Contrast, checked by a script** (scratch; it reads both palettes from `index.css`): in the dark theme every text pair is at least 4.5:1 (the lowest is 5.78:1, muted text on the warning background), and the outline of tags, inputs and buttons is 3.66:1 on the page.
  - **Found on the way, left as it is:** in the light theme, `--color-border-strong` (#a1a1aa, from the design) is 2.56:1 on white, under the 3:1 asked for the outline of an input.
- **No light flash:** an inline script in `index.html` sets `data-theme` on `<html>` before anything is drawn: the saved choice, or else `prefers-color-scheme`. It repeats `THEME_STORAGE_KEY` and `DARK_THEME_QUERY` from `config.js`, because it runs before the bundle loads.
- **State in App:** `theme` starts from that attribute (`getPageTheme`), an effect keeps the attribute in step, and the header button saves the choice (`utils/theme.js`, like `utils/token.js`). Nothing is saved before that click, so the site keeps following the system, also when the system changes with the site open (a `change` listener on the media query, ignored once a choice is saved).
- **The header button** (`header__theme`, round, 40px, outlined): a moon in the light theme, a sun in the dark one. Its name and `title` say what a click does ("Ativar tema escuro" or "Ativar tema claro"), so it has no `aria-pressed`. It shows for everyone, in a `header__controls` group with the account. It was first the last item on the right, after "Entrar" or the account; with the phone menu (see "Phone layout") it moved before the account, as the plan had it.
- **Logo:** `logo-dark.png` was made from `logo.png` by a scratch script (a browser canvas). Every blue or colorless pixel became the dark theme's blue (#93b1ff) with its transparency kept; the yellow and green of the bulb stayed. The `</>` is cut out of the logo, so it shows the page's background in both themes. The header picks the image by theme.
- **Checked:** lint and build clean. A new browser flow, 32 of 32:
  - with nothing saved, the site follows the system (light and dark), already dark before any script of the site runs, and follows a system change with the site open;
  - a click (and Enter) switches, saves and keeps the focus on the button; after a reload the saved theme wins over the system, also before the bundle runs, and a system change no longer moves it;
  - the logo and the icon follow the theme;
  - the header fits at 1280, 768, 390 and 320px, logged out, as a user and as an admin (the check changed with the phone menu: see "Phone layout");
  - dark screenshots of the home page, the cards, the signin popup with a field error, the corrections popup, `/favoritos`, `/admin` and the header on phones.
  - The other flows still pass: cards 44, favorites 36, list 53, login 31, admin 81.
- **The pills' outlines looked jagged to Nicolas** (a 1920×1080 screen at 100%, so one screen pixel per CSS pixel): checked enlarged, the curves are smoothed correctly. A 1px curve just has few pixels at that density, and shows more with strong contrast (the blue pill, light lines on the dark page). The 1.5px borders are drawn as 1px there. An inset shadow looked the same; a 2px outline or a fill without outline looked smoother. Nicolas kept the outlines as they are.

## Phone layout (2026-12-30)

Asked by Nicolas from screenshots of a phone: the filters took a whole screen before the first card (one pill per line, the computer's column kept above the cards), and the header's links went to a second line. The design has only the computer's page; he chose each option below.
- **Filters:** above the cards (up to 1023px) the pills of a group go side by side. On phones (up to 599px) the groups also wait behind a "Filtros" button (`aria-expanded`), which says how many filters are on ("Filtros (1)") and then has the look of a chosen pill. The groups stay open while choosing, so several filters can be picked; the count and "Limpar filtros" stay visible under the button. The first card now starts 168px under the title on a phone.
- **Header on phones (up to 599px), logged in:** the logo, the theme button and a menu button ("Menu", `aria-expanded`, `aria-controls`) on one line. The menu is the account's own `<nav>`, shown under the header across the screen (the name, Revisão for an admin, Favoritos, Sair). It closes on its button, a link, Sair, a click or tap outside it, and Escape, which gives the focus back to the button; it starts closed at the next login. Logged out there is no menu: "Entrar" fits beside the logo and stays one tap away. From 600px up, the links stay in the bar; the name ("Olá, …") shows from 768px, where it fits.
- **The theme button moved before the account,** on every screen: the menu button then comes last on a phone, and the menu (its `<nav>`) follows its button in the page order, so Tab goes from the button into the menu.
- **Checked:** lint and build clean; a new browser flow, 35 of 35: the button and the count on a phone, the first card under 200px from the title, the pills side by side at 390 and 320px with no horizontal scroll, a choice shown on the button, the groups kept open, Limpar filtros, Space and Tab; no button and the groups shown on a tablet (pills side by side) and a computer (the column as before); no menu logged out; the menu opened by a tap under the header, with its items, Tab into it, closed by Escape (focus back), a tap outside, Favoritos and Sair, closed at the next login, dark in the dark theme; from 600px up no menu button, the name in full from 768px. The theme flow's header check (now 41 of 41) covers 1280, 1024, 768, 700, 600, 390 and 320px, logged out, as a user and as an admin: one line, nothing overlapping, the theme button before the account. The other flows still pass: cards 44, favorites 36, list 53, login 31, admin 81.

## First real collection (2026-12-09)

- **Cost:** dry run US$ 0.128 (search 0.114, reviewer 0.014), save with `--from-search` US$ 0.014. **US$ 0.142 in all.**
- **12 events saved, all `pending`:** 9 `approve`, 2 `unsure` (MACHINE AGE, Maratona de Empreendedorismo UFRGS), 1 `reject` (TICNES AI, only for students from African Portuguese-speaking countries). The save gave the same recommendations as the dry run.
- **More Brazilian than dry run 2:** 7 of 12 events are in Brazil, 4 come from Devpost, and every Devpost event had excerpts.
- **Second run with the same saved search:** 12 repeated, 0 new, 0 reviewer calls, US$ 0. `lastSeenAt` changed on all 12 and no record was created. The test with a new search comes with the next weekly collection.
- **The stored name is the one confirmed in the source**, so it can differ from the search's (`Hack The Path` became `Hack The Path 2027`, `Hackathon Smart Agro 2027` became `Hackathon Smart Agro – ExpoLondrina 2027`). Both were still found as repeated, by link and shared name words.
- **To watch:**
  - The Ocean Game Jam page (globalgamejam.org, not blocked) was not used: the fetch failed or had almost no text, and the reviewer read the search excerpts instead. The summary does not print why (`note`).
  - The InnovArt link is a listing page (`boranatech.com.br/eventos`), not the event's own page.
