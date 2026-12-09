---
name: run-evals
description: Run the reviewer AI evals and compare them with the previous result. Spends OpenRouter credits (about US$ 0.02 per model).
disable-model-invocation: true
argument-hint: "[--models=a,b] [--only=case,case]"
allowed-tools: Bash(npm --prefix backend run eval*)
---

Measure the reviewer AI (AI 2) against the answer key in `backend/evals/cases.json`. Typing /run-evals is Nicolas's go-ahead to spend up to the limit below.

1. Run: `npm --prefix backend run eval -- <options> --max-cost=0.30`, where `<options>` is `$ARGUMENTS` if given, otherwise `--models=anthropic/claude-haiku-5.5` (the model in use; about US$ 0.02).
2. Compare with the previous run: `npm --prefix backend run eval:compare` (free; it takes the two latest files in `backend/evals/results`).
3. Report in Portuguese:
   - per model: goal met or not (pages: at least 13 of 15 right and no problem case approved), right answers, problem cases approved, wrong dates that passed the checks, cost;
   - the cases that changed since the last run, and for each miss the reviewer's reason in one line;
   - whether a change looks like a real effect or run-to-run variation (one case flipping is not enough to tell).
4. Ask whether to keep the new results file in git. Do not change `cases.json` (the answer key) without Nicolas's decision.
