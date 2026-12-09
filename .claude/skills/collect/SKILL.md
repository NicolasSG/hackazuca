---
name: collect
description: Collect hackathons into MongoDB. Runs a dry run first, summarizes it, and saves only after Nicolas confirms. Spends OpenRouter credits.
disable-model-invocation: true
argument-hint: "[max cost in US$, default 0.25]"
allowed-tools: Bash(npm --prefix backend run collect*)
---

Run a hackathon collection. Typing /collect is Nicolas's go-ahead for the dry run only; the real run needs a second, explicit yes.

Max cost: use `$ARGUMENTS` as US$ if it is a number, otherwise 0.25.

1. Dry run (searches, reads the sources, asks the reviewer AI, writes nothing):
   `npm --prefix backend run collect -- --dry-run --max-cost=<max cost>`
   If it fails to connect to MongoDB, stop and say so.
2. Summarize in Portuguese:
   - cost and the counts line;
   - each event that would be saved: name, recommendation (approve, reject, unsure), source (page, search_excerpt, none) and the reviewer's reason in one line;
   - anything odd: Devpost events with no excerpt, HTTP errors, failures, the cost limit reached.
3. Ask whether to save these events.
4. Only after an explicit yes, save them by reusing the dry run's search (the path it printed after "Search results saved to"), so no new search is paid and the same events are handled:
   `npm --prefix backend run collect -- --from-search=<that path> --max-cost=<max cost>`
   The reviewer AI reads each event again (about US$ 0.001 each), so a recommendation can still differ a little from the dry run; point out any that did. Then summarize what was saved and what was only marked as seen again.

Rules:
- Never read, print or change `backend/.env`.
- Never fetch devpost.com pages; Devpost data comes only from search excerpts.
- The collector saves only `pending` or rule-based `rejected` events. Never mark an event approved: Nicolas approves in /admin.
