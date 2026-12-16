---
marp: true
title: SecondBrain Dropzone — POC demo
paginate: true
---

# SecondBrain Dropzone
## POC demo — internal

A local-only personal inbox for links, PDFs, screenshots and voice notes, with automatic categorisation, summaries and natural-language hybrid search.

Ticket: SCRUM-50 · Scope: `docs/poc-scope.md` · Architecture: ADR-0001

---

# The problem

- We send messages to ourselves or leave dozens of open tabs with articles, recipes, movies and ideas — and never find them again.
- The content comes in many formats: links, screenshots, voice notes, PDFs.
- There is no single place where you can ask for it in your own words.

*Source: poc-scope.md §1*

---

# The solution

An inbox where you drop anything — a link, a screenshot, a voice note, a PDF. The system:

- **categorises it automatically** (fixed list: Technology, Recipes, Movies & TV, Ideas, Work, Personal) and adds tags,
- **writes a summary** of 2–3 sentences, in the language of the content,
- **lets you find it by asking in natural language**, e.g. "find that article about databases",
- **captures from a phone** through a Telegram bot: send a link, photo, PDF or voice note and it appears in the inbox.

Everything runs **locally** with one `docker compose up`.

*Source: poc-scope.md §2, §4*

---

# Who it is for

- **Primary user:** Ilias himself — and in general anyone who saves many small things every day and wants to find them again.
- **Where:** desktop (web inbox) and phone / anywhere (Telegram capture channel).
- **POC assumption:** a single user, no login.

*Source: poc-scope.md §3*

---

# Architecture

Per ADR-0001. Everything runs in local `docker compose`.

```mermaid
flowchart LR
  User((User))
  TG[Telegram]
  subgraph DockerCompose[docker compose - local only]
    FE[frontend<br/>React + Vite SPA<br/>nginx proxy adds bearer token]
    BOT[telegram-bot<br/>Laravel long polling]
    API["app (REST API)<br/>Laravel REST API<br/>PHP 8.3"]
    W[worker<br/>queue:work<br/>tesseract + pdftotext]
    DB[(db<br/>PostgreSQL 17 + pgvector<br/>items, tsvector, embedding,<br/>jobs queue)]
    FS[(uploads volume)]
    OLL[ollama<br/>~3B chat model + bge-m3]
    WH[whisper<br/>faster-whisper sidecar HTTP]
  end
  WEB[Websites / articles]

  User --> FE
  User --> TG
  TG <-.->|long polling| BOT
  FE -->|REST /api| API
  BOT -->|REST /api| API
  API -->|store files| FS
  API -->|insert item pending| DB
  API -->|dispatch job chain| DB
  DB -->|jobs table| W
  W -->|read files| FS
  W -->|scrape| WEB
  W -->|HTTP| WH
  W -->|HTTP| OLL
  W -->|text, category, summary, embedding, status| DB
  API -->|hybrid_search| DB
  API -->|query embedding| OLL
```

*Source: ADR-0001, docs/architecture.md, docker-compose.yml (SCRUM-16)*

---

# Architecture — how it works

- **Ingestion:** the API stores the item as `pending` and dispatches a job chain *extract → summarize/categorize → embed* on the Laravel **database queue** (no Redis). The `worker` runs it: status `pending → processing → ready`, or `failed` with an error.
- **Extraction:** links via HTTP fetch + readability; PDFs via `pdftotext` (OCR if scanned); images via `tesseract` (Greek + English); audio via the `whisper` faster-whisper sidecar.
- **Understanding:** a small local chat model in `ollama` picks one category and writes the summary; `bge-m3` creates one embedding per item.
- **Search:** `hybrid_search()` in Postgres combines keyword search (full-text, Greek + English) and vector search (pgvector, cosine) with Reciprocal Rank Fusion. No LLM answer and no filters inside search.
- **Single user:** the API is protected by a bearer token that the frontend proxy adds.

*Source: ADR-0001, docs/architecture.md*

---

# Demo flow

About 10 minutes, on local `docker compose`. *Source: poc-scope §7, test-strategy §3*

| # | Step | Level |
|---|---|---|
| 1 | `docker compose up`, open the web inbox | L1 |
| 2 | Paste a databases article (`link-01`): `processing` → `ready` with title, category and summary | L2 |
| 3 | Drop a recipe PDF (`pdf-01`, lentil soup with lemon): `ready` with category | L2 |
| 4 | Drop a Greek screenshot: OCR text shown | L3 |
| 5 | Upload a voice note about a film (`voice-01`): transcript shown | L4 |
| 6 | From a phone, send a link, a photo and a voice note to the Telegram bot: they appear in the web inbox. *Depends on the Telegram bot token, pending approval.* | L5 |
| 7 | Filter the list by category | demo |
| 8 | Natural-language search: the databases article plus 2–3 of the 10 fixture queries (`qa/fixtures/queries.json`), e.g. "η ταινία του Κακογιάννη με τη Μελίνα Μερκούρη" and "how do ETag and Cache-Control headers work" | L2 search |
| 9 | *Nice-to-have:* show a failed item and retry it | demo |
| 10 | Pass/fail per level from QA evidence (SCRUM-47) | SCRUM-47 |

---

# Success criteria L1–L5

Scored pass/fail at 21:00 with QA evidence. L1 and L2 are the minimum for success. *Source: poc-scope.md §6*

| Level | Criteria |
|---|---|
| **L1 — Infra** | `docker compose up` from a clean clone starts the app, the worker and Postgres+pgvector with no manual steps. · CI runs lint + tests on every PR and is green on `main`. · No secrets in the repo; only `.env.example`. |
| **L2 — Core** | A URL or PDF dropped in the web UI becomes an item with extracted text, summary and category in under 60 seconds. · At least 13 of 15 (10 links, 5 PDFs) ingest without error. · The category is correct for at least 8 of the 10 links (measured on links only, judged by QA). · Natural-language hybrid search (Greek + English) has the right item in the top 3 for at least 8 of 10 queries. · The UI shows the inbox list, item detail and search. |
| **L3 — OCR** | For 5 screenshots, text is extracted and searchable, and at least 4 are found by a word they contain. |
| **L4 — Whisper** | For 3 clips up to 1 minute, the transcript is stored and each clip is found by a spoken phrase. |
| **L5 — Capture channel** | A message with a link, file or voice note sent to the Telegram bot appears as an item in the inbox end to end, shown in a successful demo. |

---

# Results

To be filled **only** from QA evidence recorded in SCRUM-41 … SCRUM-47 after the 21:00 measurement. A level that was not run is NOT RUN, not PASS.

| Criterion | Threshold | Measured | Result | Evidence |
|---|---|---|---|---|
| L1 `docker compose up` from a clean clone | App, worker, Postgres+pgvector, no manual steps | TBD — to be filled when measured | TBD | SCRUM-41 |
| L1 CI lint + tests green on `main` | Green on `main` | TBD — to be filled when measured | TBD | SCRUM-41 |
| L1 no secrets; only `.env.example` | Scan clean | TBD — to be filled when measured | TBD | SCRUM-41 |
| L2 ingest without error | ≥ 13/15 | TBD — to be filled when measured | TBD | SCRUM-42 |
| L2 time to `ready` | < 60 s for each `ready` item in the 15 | TBD — to be filled when measured | TBD | SCRUM-42 |
| L2 category on the 10 links | ≥ 8/10 | TBD — to be filled when measured | TBD | SCRUM-42 |
| L2 search, right item in top 3 | ≥ 8/10 | TBD — to be filled when measured | TBD | SCRUM-43 |
| L2 UI list, detail, search | All three shown | TBD — to be filled when measured | TBD | SCRUM-42 |
| L3 screenshots findable | ≥ 4/5 | TBD — to be filled when measured | TBD | SCRUM-44 |
| L4 voice clips findable | 3/3 | TBD — to be filled when measured | TBD | SCRUM-45 |
| L5 Telegram item in the inbox, and a demo | poc-scope.md §6 L5 | TBD — to be filled when measured | TBD | SCRUM-46 |
| Rollup per level L1–L5 | — | TBD — to be filled when measured | TBD | SCRUM-47 |

---

# Next

Post-POC ideas listed in poc-scope.md — **not in scope** for the POC, not commitments:

- Browser extension (post-POC list)
- Filters inside search, including date filters
- An LLM-generated answer in search results

*Source: poc-scope.md §4 (out of scope)*

---

# Thank you

Internal POC demo — not for publication or sharing outside the team without Ilias's approval.
