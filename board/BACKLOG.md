# Backlog (owner: Antonia)

Source of truth: Jira project **SCRUM** — [SCRUM board](https://liakooras.atlassian.net/jira/software/projects/SCRUM/boards).
Team rules: [docs/GUARDRAILS.md](../docs/GUARDRAILS.md). The sample issues SCRUM-1 to SCRUM-4 are not part of this project and are left untouched.

> **Deadline:** today, **16 Dec 2026, 21:00 Athens time**, for the **full** scope. The team works non-stop. At 21:00 each level is scored pass/fail with QA evidence; levels 1 and 2 are the minimum for success (see [docs/poc-scope.md](../docs/poc-scope.md) section 6).

## Priority order
| Priority | Level | Tickets |
|---|---|---|
| 1 | Infra: repo, CI, docker-compose Postgres+pgvector | SCRUM-13, SCRUM-14, SCRUM-15, SCRUM-16, SCRUM-17, SCRUM-18, SCRUM-19 |
| 2 | Core: link + PDF ingestion, summary, categorisation, hybrid search, web UI | SCRUM-20, SCRUM-21, SCRUM-22, SCRUM-23, SCRUM-24, SCRUM-27, SCRUM-28, SCRUM-29, SCRUM-30, SCRUM-31, SCRUM-32, SCRUM-33, SCRUM-35 |
| 3 | OCR screenshots | SCRUM-25 |
| 4 | Whisper voice notes | SCRUM-26 |
| 5 | Capture channel (Telegram bot, long polling) | SCRUM-34 (blocked on bot token approval) |

SCRUM-36 (e2e) and SCRUM-37 (CI integration/e2e) are done if time allows after levels 1–2.

## Epics
| Jira | Epic | Owner |
|------|------|-------|
| SCRUM-5 | Infrastructure & CI | Kostas (DevOps) |
| SCRUM-6 | Data layer | Dimitra (DB Specialist) |
| SCRUM-7 | Ingestion workers | Giorgos (Senior Backend) |
| SCRUM-8 | Search | Giorgos (Senior Backend) & Dimitra (DB Specialist) |
| SCRUM-9 | Frontend | Nikos (Senior Frontend) |
| SCRUM-10 | Capture channel | Giorgos (Senior Backend) |
| SCRUM-11 | QA | Sofia & Aris (QA) |
| SCRUM-12 | Product & Architecture | Maria (Product Owner) & Stelios (Architect) |

## Tickets
| Priority | Jira | Ticket | Epic | Owner | Sprint | Status |
|---|---|---|---|---|---|---|
| P1 | [SCRUM-13](https://liakooras.atlassian.net/browse/SCRUM-13) | Define POC scope & success criteria | Product & Architecture | Maria | Sprint 0 | review (draft ready, awaiting Ilias's approval) |
| P1 | [SCRUM-14](https://liakooras.atlassian.net/browse/SCRUM-14) | ADR-0001: architecture & tech stack | Product & Architecture | Stelios | Sprint 0 | review (accepted stack; latest updates) |
| P1 | [SCRUM-15](https://liakooras.atlassian.net/browse/SCRUM-15) | Repo skeleton (backend Laravel + frontend Vite/React) | Infrastructure & CI | Kostas | Sprint 0 | todo |
| P1 | [SCRUM-16](https://liakooras.atlassian.net/browse/SCRUM-16) | docker-compose: db (pgvector pg17), Laravel api, queue worker, whisper sidecar, ollama, frontend | Infrastructure & CI | Kostas | Sprint 0 | todo |
| P1 | [SCRUM-17](https://liakooras.atlassian.net/browse/SCRUM-17) | CI skeleton: GitHub Actions lint + unit tests on every PR | Infrastructure & CI | Kostas | Sprint 0 | todo |
| P1 | [SCRUM-18](https://liakooras.atlassian.net/browse/SCRUM-18) | DB schema & migrations (items with embedding vector(1024), status, error, categories, tags) | Data layer | Dimitra | Sprint 0 | todo |
| P1 | [SCRUM-19](https://liakooras.atlassian.net/browse/SCRUM-19) | Test strategy | QA | Sofia | Sprint 0 | todo |
| P2 | [SCRUM-20](https://liakooras.atlassian.net/browse/SCRUM-20) | API for creating items (link, file upload) | Ingestion workers | Giorgos | Sprint 1 | todo |
| P2 | [SCRUM-21](https://liakooras.atlassian.net/browse/SCRUM-21) | API for listing, item detail and retry | Ingestion workers | Giorgos | Sprint 1 | todo |
| P2 | [SCRUM-22](https://liakooras.atlassian.net/browse/SCRUM-22) | Worker skeleton & ingestion pipeline (Bus::chain, status pending → ready/failed) | Ingestion workers | Giorgos | Sprint 1 | todo |
| P2 | [SCRUM-23](https://liakooras.atlassian.net/browse/SCRUM-23) | Scraping articles from links | Ingestion workers | Giorgos | Sprint 1 | todo |
| P2 | [SCRUM-24](https://liakooras.atlassian.net/browse/SCRUM-24) | Text extraction from PDFs (pdftotext) | Ingestion workers | Giorgos | Sprint 1 | todo |
| P2 | [SCRUM-27](https://liakooras.atlassian.net/browse/SCRUM-27) | Categorisation, tags & summary with the Ollama chat model | Ingestion workers | Giorgos | Sprint 1 | todo |
| P2 | [SCRUM-28](https://liakooras.atlassian.net/browse/SCRUM-28) | Embeddings (bge-m3), indexes (custom FTS config + HNSW) & hybrid_search() SQL function | Search | Dimitra | Sprint 1 | todo |
| P2 | [SCRUM-29](https://liakooras.atlassian.net/browse/SCRUM-29) | POST /api/search endpoint calling hybrid_search() | Search | Giorgos | Sprint 1 | todo |
| P2 | [SCRUM-30](https://liakooras.atlassian.net/browse/SCRUM-30) | Frontend skeleton & API client | Frontend | Nikos | Sprint 1 | todo |
| P2 | [SCRUM-31](https://liakooras.atlassian.net/browse/SCRUM-31) | Web inbox: dropzone for files and links | Frontend | Nikos | Sprint 1 | todo |
| P2 | [SCRUM-32](https://liakooras.atlassian.net/browse/SCRUM-32) | Inbox list & item detail with status, category, summary | Frontend | Nikos | Sprint 1 | todo |
| P2 | [SCRUM-33](https://liakooras.atlassian.net/browse/SCRUM-33) | Natural-language search UI | Frontend | Nikos | Sprint 1 | todo |
| P2 | [SCRUM-35](https://liakooras.atlassian.net/browse/SCRUM-35) | Integration tests for ingestion & search API | QA | Sofia | Sprint 1 | todo |
| P2 | [SCRUM-36](https://liakooras.atlassian.net/browse/SCRUM-36) | E2E tests of the demo script (Playwright) | QA | Aris | Sprint 1 | todo |
| P2 | [SCRUM-37](https://liakooras.atlassian.net/browse/SCRUM-37) | CI: integration & e2e test stages | Infrastructure & CI | Kostas | Sprint 1 | todo |
| P3 | [SCRUM-25](https://liakooras.atlassian.net/browse/SCRUM-25) | OCR for images/screenshots (Greek + English) | Ingestion workers | Giorgos | Sprint 1 | todo |
| P4 | [SCRUM-26](https://liakooras.atlassian.net/browse/SCRUM-26) | Transcription of voice notes with faster-whisper (sidecar) | Ingestion workers | Giorgos | Sprint 1 | todo |
| P5 | [SCRUM-34](https://liakooras.atlassian.net/browse/SCRUM-34) | Telegram bot: save link, photo, PDF, voice note | Capture channel | Giorgos | Sprint 1 | blocked (waiting for Ilias's approval of TELEGRAM_BOT_TOKEN) |

## CI plan (Kostas, DevOps)
The code is hosted on **GitHub**, so CI is **GitHub Actions** (`.github/workflows/ci.yml`).

**Sprint 0 — SCRUM-17 (CI skeleton):**
- Trigger: every pull request (PR) and push to `main`.
- Job `backend`: PHP 8.3 + Composer, `./vendor/bin/pint --test` (lint), `php artisan test` (PHPUnit/Pest, unit tests with fake providers, no network/keys).
- Job `frontend`: Node 22, `eslint`, `tsc --noEmit`, `vitest run` (Vite + React).
- No secrets are needed for lint/unit tests.

**Sprint 1 — SCRUM-37 (integration & e2e):**
- Service container `pgvector/pgvector:pg17` (also holds the queue).
- Integration tests job (Sofia, SCRUM-35).
- Playwright e2e job on top of `docker compose up` (Aris, SCRUM-36).
- Optional coverage report.

**Merge rules:** no merge without green CI and a review (QA, plus Stelios/Dimitra where contracts or schema change). Branch protection on `main` is proposed — only with Ilias's approval.
