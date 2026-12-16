# Test strategy — SecondBrain Dropzone

- Author: Sofia (QA)
- Ticket: [SCRUM-19](https://liakooras.atlassian.net/browse/SCRUM-19)
- Date: 2026-12-16
- Source of truth for pass/fail: [docs/poc-scope.md](poc-scope.md) §6. This file says how those criteria are measured. It does not add criteria.
- Related: [ADR-0001](adr/0001-architecture-and-stack.md), [architecture.md](architecture.md), [GUARDRAILS.md](GUARDRAILS.md), [board/BACKLOG.md](../board/BACKLOG.md)

Levels 1 and 2 are the minimum for the POC to count as successful. At **21:00 Europe/Athens on 2026-12-16** every level is pass/fail, with QA evidence. A level that was not run is **NOT RUN**, not PASS ([SCRUM-47](https://liakooras.atlassian.net/browse/SCRUM-47)).

The running stack for these tests is the one in SCRUM-15, SCRUM-16, and SCRUM-17: Laravel (PHP 8.3, Pest, Pint), React + Vite + TypeScript (Node 22, ESLint, Vitest), Postgres + pgvector, Laravel database queue (no Redis). CI is `.github/workflows/ci.yml` with jobs `backend`, `frontend`, and `pr-rules`, once [PR #4](https://github.com/IliasMaz/secondbrain-dropzone/pull/4) merges. Older sentences in ADR-0001 and architecture.md still name Python, FastAPI, Redis, and Next.js. Tests follow the Laravel stack above.

## 1. Test levels

| Level | What it proves | Owner | Where it runs |
|---|---|---|---|
| Unit | Pure logic with fake providers. No network, no API keys, no real model. Does not score L2–L5. | The dev who changes the code | **CI**, every PR, after PR #4: job `backend` (Pint + Pest), job `frontend` (ESLint + Vitest). Same commands locally. |
| Integration + API | Workers per type (link scrape, PDF text, OCR, Whisper), status `pending → processing → ready` or `failed`, timing under 60s, categorization, `GET /api/search?q=`. | Sofia | **Local `docker compose`** for the scored L2–L4 runs (real worker, OCR, Whisper, model, wall clock). Automated API tests ([SCRUM-35](https://liakooras.atlassian.net/browse/SCRUM-35)) use Postgres+pgvector and the database queue with fake providers. They run locally until [SCRUM-37](https://liakooras.atlassian.net/browse/SCRUM-37) adds the CI job, then in **CI**. They do not replace the scored dataset run. |
| End to end | Capture → process → natural-language search, the Telegram demo, and the demo script in poc-scope.md §7. | Aris | **Local `docker compose`** (Playwright, [SCRUM-36](https://liakooras.atlassian.net/browse/SCRUM-36), and the Telegram demo). A Playwright CI job is SCRUM-37 and is not required for the 21:00 report. |

Stored item statuses are `pending`, `processing`, `ready`, and `failed` (SCRUM-22). `pending` means the item is queued: the job is on the database queue and the worker has not started. Integration tests assert `pending → processing → ready`, or `failed`. They do not look for a stored value named `queued`.

### Workers Sofia's integration tests cover

Each path is one item created through the API and watched until a terminal status. The test records the status sequence, the seconds, the extracted text or transcript, the summary, and the single slug.

| Worker | Input | What is asserted |
|---|---|---|
| Link scrape | `type = link` | Page text, then a summary and one category. |
| PDF text | text-layer PDF (`pdf-01` … `pdf-04`) | Text from the file, then a summary and one category. |
| OCR | screenshot, or scanned `pdf-05` | OCR text (Greek and English) stored, then a summary and one category. |
| Whisper | voice clip | Transcript stored, then a summary and one category. |

Search checks call `GET /api/search?q=` with the query text in `q`. That is the contract in `docs/api.md` on [PR #14](https://github.com/IliasMaz/secondbrain-dropzone/pull/14), confirmed by the architecture review there, and the call the frontend client makes on [PR #10](https://github.com/IliasMaz/secondbrain-dropzone/pull/10) (`searchItems`, default `mode=hybrid`, default `limit=20`). Rank is the order of `data`. The scored run does not set `mode` and does not add filters. Older sentences in architecture.md still show `POST /api/search`. Timing for the scored run is wall-clock seconds from the create response to `ready` or `failed`, and the bar is under 60 seconds. Unit tests stay on fake providers and do not call these workers.

## 2. Levels L1–L5

Wording below is poc-scope.md §6, in English. Thresholds are those sentences, not new ones.

| Level | Criterion (poc-scope.md §6) | Threshold | Dataset | Verify |
|---|---|---|---|---|
| L1 Infra | From a clean clone, `docker compose up` starts the app, the worker, and Postgres+pgvector, with no manual steps. | All three up, no manual steps | — | [SCRUM-41](https://liakooras.atlassian.net/browse/SCRUM-41) Sofia |
| L1 | CI runs lint + tests on every pull request and is green on `main`. | Green `backend` and `frontend` on `main`, plus the PR run | — | SCRUM-41 |
| L1 | No secret in the repo; only `.env.example`. | Secret scan clean | — | SCRUM-41 |
| L2 Core | A URL or PDF dropped in the web UI becomes an item with extracted text, a summary, and a category in less than 60 seconds. | Each `ready` item in the 15 finished in under 60s | 10 links + 5 PDFs | [SCRUM-42](https://liakooras.atlassian.net/browse/SCRUM-42) Sofia |
| L2 | At least 13 of 15 (10 links, 5 PDFs) ingest without error. | ≥ 13/15 `ready`, with text and a summary | same | SCRUM-42 |
| L2 | The category is correct for at least 8 of 10 (QA judges). | ≥ 8/10, **scored on the 10 links only** | `link-01` … `link-10` | SCRUM-42 |
| L2 | Hybrid natural-language search (Greek and English) returns the right item in the top 3 for at least 8 of 10 queries. | ≥ 8/10, rank 1, 2, or 3 | 10 queries | [SCRUM-43](https://liakooras.atlassian.net/browse/SCRUM-43) Aris |
| L2 | The UI shows the inbox list, item detail, and search. | All three visible | demo script §7 | SCRUM-42 |
| L3 OCR | For 5 screenshots, the text is extracted and becomes searchable, and at least 4 are found with a word they contain. | ≥ 4/5 | 5 screenshots | [SCRUM-44](https://liakooras.atlassian.net/browse/SCRUM-44) Aris |
| L4 Whisper | For 3 clips of up to 1 minute, the transcript is stored and each clip is found with a phrase that was spoken. | 3/3 | 3 clips | [SCRUM-45](https://liakooras.atlassian.net/browse/SCRUM-45) Aris |
| L5 Capture | One capture channel (ADR-0001: the Telegram bot) brings an item into the inbox end to end, and this is presented in a demo. | One item in the inbox, demo given | Telegram demo | [SCRUM-46](https://liakooras.atlassian.net/browse/SCRUM-46) Aris |

SCRUM-43 through SCRUM-46 are Aris. Sofia owns SCRUM-41, SCRUM-42, and the SCRUM-47 rollup.

Two L2 numbers stay independent. An item that reaches `ready` with text and a summary counts toward 13/15 even when its category is wrong. The under-60s row fails if any `ready` item in the 15 took 60 seconds or more. An item still `processing` at 60 seconds is not ingest-OK and fails the timing row. A `failed` item is an ingest miss. Its time is recorded and is not a timing miss by itself.

## 3. Datasets

Expected categories are committed **before any measurement run**. Do not edit them after seeing a result. Fixtures are synthetic or public. No secrets and no personal data. Each file is under 1 MB.

| Set | Files | Ticket | Used for |
|---|---|---|---|
| L2 core, 15 items: 10 links + 5 PDFs | `qa/fixtures/manifest-links-pdfs.json`, `qa/fixtures/README-links-pdfs.md` | [SCRUM-38](https://liakooras.atlassian.net/browse/SCRUM-38), [PR #15](https://github.com/IliasMaz/secondbrain-dropzone/pull/15) | ≥ 13/15 ingest OK, each `ready` item under 60s, category ≥ 8/10 on the 10 links |
| L2 search, 10 queries | `qa/fixtures/queries.json`, `qa/fixtures/README-queries.md` | [SCRUM-40](https://liakooras.atlassian.net/browse/SCRUM-40), [PR #16](https://github.com/IliasMaz/secondbrain-dropzone/pull/16), Aris | Right item in the top 3 for ≥ 8/10 |
| L3 + L4: 5 screenshots + 3 voice clips | `qa/fixtures/manifest.json`, `qa/fixtures/README.md` | [SCRUM-39](https://liakooras.atlassian.net/browse/SCRUM-39), [PR #12](https://github.com/IliasMaz/secondbrain-dropzone/pull/12) | OCR ≥ 4/5 findable, voice 3/3 findable |
| L5 | No fixture file. Live send to the bot. | SCRUM-46, Aris | Demo |

Ids: `link-01` … `link-10`, `pdf-01` … `pdf-05`, `img-01` … `img-05`, `voice-01` … `voice-03`, queries `q-01` … `q-10`. `link-01` is the databases article. `pdf-05` is the scanned PDF (image only). No search query expects `pdf-05`, so the L2 search score does not depend on OCR.

**L2 ingest (Sofia, local `docker compose`).** Submit all 15. Clock each one from the create response until `ready` or `failed`. Ingest OK means `ready`, with extracted text and a summary. Record seconds, status, and whether text and summary are present.

**L2 category (Sofia).** Compare the assigned slug with `expected_category` on `link-01` … `link-10` only. The five PDFs have expected categories in the manifest and are not in this 8/10. A wrong PDF category is written in the evidence and does not change the category pass/fail.

**L2 search (Aris, local `docker compose`).** Ingest all 15 first, including `pdf-05`, and wait until each is `ready` or `failed`. Send each `query` string exactly as `q` on `GET /api/search?q=`, or through the search UI, which uses that same call. Leave `mode` and `limit` at their defaults (`hybrid`, `20`). Do not add a category filter or a date filter. Map each hit in `data` back to a fixture id. A hit is `expected_id` anywhere in the top 3. Template: `qa/fixtures/README-queries.md`.

**L3 (Aris).** Upload the five screenshots. OCR text is stored. Search for a word in that file's `search_terms`. At least 4 of 5 are found.

**L4 (Aris).** Upload the three clips. Each is at most 1 minute, and the transcript is stored. Each clip is found by a phrase that was spoken (3/3). The phrase is that clip's `search_terms`.

**L5 (Aris).** The poc-scope sentence is the pass line: the Telegram bot brings an item into the inbox end to end, and the team shows that in the demo. The bot token is an environment variable only. Creating the bot needs Ilias's approval via Ntelias.

### Demo script

poc-scope.md §7 is the end-to-end script, about 10 minutes, on local `docker compose`. Aris runs it. It presents capture, processing, and natural-language search. The pass lines stay the §6 rows in the table above.

| §7 step | What the audience sees | Level |
|---|---|---|
| 1. `docker compose up`, open the web inbox | App is up | L1 |
| 2. Paste a databases article | `processing` → `ready`, title, category, summary | L2 |
| 3. Drop a recipe PDF | `ready` with a category | L2 |
| 4. Drop a Greek screenshot | OCR text on the item | L3 |
| 5. Upload a voice note about a film | Transcript on the item | L4 |
| 6. From the phone: a link, a photo, and a voice note to the bot | Those items in the web inbox | L5 |
| 7. Filter the list by category | Inbox list, as written in the demo script | demo |
| 8. Ask for the databases article, then 2–3 more of the 10 queries | Right item among the results | L2 search |
| 9. An item that failed, and retry | The failure state from the demo script | demo |
| 10. Read pass/fail per level | QA evidence | SCRUM-47 |

Step 6 is how the demo presents L5. The §6 pass line remains one item end to end, shown in that demo.

## 4. Category rules

Maria (PO) locked the slugs. Each item has **exactly one**:

`technology`, `recipes`, `movies-tv`, `ideas`, `work`, `personal`

Rules for every measured run:

- The expected slug is the one already committed in the manifest. It is chosen before the run.
- The model may return only one of those slugs. Anything else is out of list.
- On an out-of-list value, or a categorization error, retry **once**. If that retry is still out of list or still errors, store `ideas` and set status `ready`.
- That item is an ingest success. If `expected_category` is not `ideas`, it is a **wrong category**, not an ingest failure.
- No measured fixture expects `ideas`. The links, PDFs, screenshots, and voice clips all use one of the other five slugs. A fallback to `ideas` is always a category miss on a measured item.

The 10 links are two each of `technology`, `recipes`, `movies-tv`, `work`, and `personal`.

## 5. Known limitation — time phrases

Search has no date filters. Every item in a measurement run is ingested on the same day, so a time phrase in a query is only query text. It does not select a month. Queries that say "last November", "last week", or the Greek equivalent (`has_time_reference` in `queries.json`) are still scored, and they pass or fail on the words, like the other queries. Do not treat a missing date filter as an L2 failure, and do not add one for the measurement.

## 6. Pull request review

One ticket, one branch, one PR. Never push to `main`. Branch `SCRUM-<n>-<slug>`, title `SCRUM-<n>: <summary>`, every commit subject starts with `SCRUM-<n>: `. Job `pr-rules` enforces those three once PR #4 has merged. No secrets, no personal data, files under 1 MB.

| Check | Who | What "done" means |
|---|---|---|
| Acceptance criteria | QA (Sofia or Aris) | Comment **QA OK**, or comment the findings against the ticket's acceptance criteria. |
| Code review | Dev Lead (Lefteris) | Review of the change. |
| CI | GitHub Actions | `backend`, `frontend`, and `pr-rules` green. |

Merge only when all three are true. Do not approve a PR while CI is red.

A bug becomes a new Jira ticket through Antonia, with steps to reproduce. Something outside poc-scope.md is an idea for Maria (PO). It is not built in this POC ([GUARDRAILS.md](GUARDRAILS.md) §1).

### Jira flow

| When | Status | Comment |
|---|---|---|
| Work starts | In Progress | — |
| PR is open | In Review | Link to the PR |
| PR is merged | Done | — |
| SCRUM-41 … SCRUM-46 finish | stays on that ticket | **PASS** or **FAIL**, with the evidence |
| SCRUM-47 | the rollup | One section per level, filled from the table below |

## 7. Evidence for SCRUM-47

One row per criterion. Columns are fixed: criterion, measured value, threshold, PASS/FAIL, evidence link (CI run, log, or screenshot). A level that did not run is NOT RUN, with the reason, and the measured value is blank.

| Criterion | Measured | Threshold | Result | Evidence |
|---|---|---|---|---|
| L1 `docker compose up` from a clean clone | | App, worker, Postgres+pgvector, no manual steps | | |
| L1 CI lint + tests green on `main` | | Green on `main` | | |
| L1 no secrets; only `.env.example` | | Scan clean | | |
| L2 ingest without error | /15 | ≥ 13/15 | | |
| L2 time to `ready` | max ___ s | < 60s for each `ready` item in the 15 | | |
| L2 category on the 10 links | /10 | ≥ 8/10 | | |
| L2 search, right item in top 3 | /10 | ≥ 8/10 | | |
| L2 UI list, detail, search | | All three shown | | |
| L3 screenshots findable | /5 | ≥ 4/5 | | |
| L4 voice clips findable | /3 | 3/3 | | |
| L5 Telegram item in the inbox, and a demo | | poc-scope.md §6 L5 | | |

Per-item logs (id, status, seconds, assigned slug, expected slug) stay attached to SCRUM-42. The search table (query id, expected id, top 3, hit) stays attached to SCRUM-43. SCRUM-47 links those comments. It does not restate every row.
