# QA fixtures: fixed search queries

Fixed natural-language queries for the Level 2 (core) hybrid search check in [docs/poc-scope.md](../../docs/poc-scope.md) section 6. Ticket: [SCRUM-40](https://liakooras.atlassian.net/browse/SCRUM-40).

Each query names one item from [manifest-links-pdfs.json](manifest-links-pdfs.json) (SCRUM-38, pull request #15). That manifest may not be on `main` yet. `expected_id` is the fixture id in that file (`link-*` or `pdf-*`), not an application database id.

## Purpose

Level 2 requires hybrid search, in Greek and in English, to place the expected item in the **top 3** for **at least 8 of 10** queries. This file is that set of 10 queries.

## Pass rule

PASS if the expected_id appears in the top 3 results for at least 8 of the 10 queries; otherwise FAIL

A hit counts when `expected_id` is anywhere in the top 3. Rank 1, 2, or 3 is the same hit. Fewer than 8 hits is a fail.

## What is in the file

[queries.json](queries.json) is a JSON array of 10 objects:

| Field | Meaning |
|---|---|
| `id` | Stable query id, `q-01` through `q-10`. |
| `language` | `en` or `el`. |
| `query` | The exact string to send to search. Do not paraphrase it. |
| `expected_id` | Fixture id of the item that should appear in the top 3. |
| `expected_category` | Category slug of that item: `technology`, `recipes`, `movies-tv`, `work`, or `personal`. |
| `has_time_reference` | `true` when the query mentions a time ("last November", "last week", or the Greek equivalent). |

Counts taken from `queries.json`:

- **4 Greek** (`el`: q-02, q-04, q-06, q-09) and **6 English** (`en`: q-01, q-03, q-05, q-07, q-08, q-10).
- **6 links** (`link-01`, `link-03`, `link-04`, `link-05`, `link-06`, `link-08`) and **4 PDFs** (`pdf-01`, `pdf-02`, `pdf-03`, `pdf-04`).
- **3 queries with a time reference** (q-02, q-05, q-10). The other 7 have `has_time_reference` set to `false`.

`pdf-05` (the scanned PDF in the links-and-PDFs manifest) is intentionally excluded. No query expects it, so this Level 2 check does not depend on OCR. OCR is measured by Level 3.

## Known limitation

Search has no date filters or query parsing, and all fixtures are ingested on the same day, so time references ("last November", "last week") are not used for ranking. Those queries must still find the item by their content words.

Do not add a category filter or a date filter when you run this check. Score the plain query only.

## How to run

1. Ingest all **15** items in [manifest-links-pdfs.json](manifest-links-pdfs.json): the 10 links and the 5 PDFs, including `pdf-05`. The search corpus is the full Level 2 set.
2. Wait until every item is ready.
3. Run each `query` string through the search API or the search UI. Keep the query text exactly as written in `queries.json`. Method confirmed by the Architect: `GET /api/search?q=<query>&mode=hybrid&limit=20` (q required, max 2000 chars; mode hybrid|keyword|vector, default hybrid; limit 1-100, default 20). Response `{ data: [{ item, score }] }`; take the first 3 `data[].item` ids. If embedding fails, hybrid falls back to keyword; record that in the results if it happens. docs/architecture.md POST is outdated and is fixed in PR #2.
4. For each query, record the fixture ids of the **top 3** results. If the API returns its own item ids, map each result back to the manifest id (`link-*` or `pdf-*`) by URL or PDF path before scoring. `expected_id` uses those fixture ids.
5. Mark a hit when `expected_id` is one of those three ids.
6. Count the hits and apply the pass rule above.

## Results table

Copy this template and fill `top-3 ids` and `hit (Y/N)` from the run. One row per query.

| query id | expected_id | top-3 ids | hit (Y/N) |
|---|---|---|---|
| q-01 | link-01 |  |  |
| q-02 | link-03 |  |  |
| q-03 | link-04 |  |  |
| q-04 | link-06 |  |  |
| q-05 | link-05 |  |  |
| q-06 | link-08 |  |  |
| q-07 | pdf-02 |  |  |
| q-08 | pdf-01 |  |  |
| q-09 | pdf-03 |  |  |
| q-10 | pdf-04 |  |  |

Hits: ___ / 10. Result: PASS or FAIL.
