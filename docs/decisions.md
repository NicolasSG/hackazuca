# Decisions and status

Short log so any session can pick up where the last one stopped. Full plan: first delivery = collector up to the database.

## Status

| Step | State |
|---|---|
| 1. Repository and base | done |
| 2. Models (`Hackathon`, `CollectionRun`) | done |
| 3. Duplicate detection | done |
| 4. Source page and AI verification | in progress |
| 5. Orchestration (`npm run collect`) | todo |
| 6. Evals | todo |
| 7. Claude Code setup (CLAUDE.md, hooks, skills, MCP) | todo |

## Decisions

- **Own git repository in this folder.** `C:/Users/Nicolas/projects` is another repo (remote `therian-haven`); nothing here may be committed there.
- **Language:** code, comments, commits and technical docs in English. Site text and the AI reviewer's `reason` in Portuguese.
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
