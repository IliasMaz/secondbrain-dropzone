# Sprint status (owner: Antonia)

## Sprint 0 — Planning & foundations
**Goal:** agreed POC scope, decided architecture, repo skeleton, CI skeleton, docker-compose and DB schema.

**Current state (2026-12-16):**
| Jira | Ticket | Owner | State |
|------|--------|-------|-------|
| SCRUM-13 | POC scope & success criteria (docs/poc-scope.md) | Maria | draft ready — awaiting Ilias's approval |
| SCRUM-14 | ADR-0001 + docs/architecture.md | Stelios | accepted stack (Laravel + React), locked details recorded |
| SCRUM-15 | Repo skeleton | Kostas | todo |
| SCRUM-16 | docker-compose | Kostas | todo |
| SCRUM-17 | CI skeleton (GitHub Actions) | Kostas | todo |
| SCRUM-18 | DB schema & migrations | Dimitra | todo |
| SCRUM-19 | Test strategy | Sofia | todo |

- Backlog created in Jira SCRUM: 8 epics + 25 tickets (SCRUM-5 to SCRUM-37).
- Team rules: docs/GUARDRAILS.md.
- No application code written yet.
- GitHub repo IliasMaz/secondbrain-dropzone exists; `main` holds the initial docs commit (b300dc9). Later doc updates are local only.

**Blocked:** SCRUM-34 (Telegram bot) — waiting for Ilias's approval of the bot token (`TELEGRAM_BOT_TOKEN`).

**Open for Ilias (via Ntelias, approvals only):** scope approval, Telegram bot token approval.

**Deadline:** 16 Dec 2026, 21:00 Athens time, for the full scope. Order: 1 Infra → 2 Core → 3 OCR → 4 Whisper → 5 Capture channel (see board/BACKLOG.md).

## Backlog by priority (updated 2026-12-16 ~19:55 Athens time)

Stack confirmed: Laravel (API + queue workers, Laravel database queue on the same Postgres, no Redis), React + Vite, Postgres + pgvector (vector(1024), one embedding per item), readability.php (links), pdftotext (PDFs), tesseract in the worker image, faster-whisper sidecar over HTTP, local Ollama (bge-m3 embeddings + small ~3B chat model). Some existing tickets still show older stack wording; a "Stack (per ADR-0001)" section was appended to those instead of rewriting them.

Priorities: P1 = Highest, P2 = High, P3 = Medium, P4 = Low, P5 = Lowest, plus label p1..p5.

### Epics
| Jira | Epic | Priority | Owner | Status |
|------|------|----------|-------|--------|
| SCRUM-5 | Infrastructure & CI | P1 | Kostas | To Do |
| SCRUM-6 | Data layer | P1 | Dimitra | To Do |
| SCRUM-11 | QA | P1 | Sofia | To Do |
| SCRUM-12 | Product & Architecture | P1 | Maria | To Do |
| SCRUM-7 | Ingestion workers | P2 | Giorgos | To Do |
| SCRUM-8 | Search | P2 | Giorgos | To Do |
| SCRUM-9 | Frontend | P2 | Nikos | To Do |
| SCRUM-10 | Capture channel | P5 | Giorgos | To Do |

### P1 — Infrastructure
| Jira | Ticket | Owner | Status | Success criterion |
|------|--------|-------|--------|-------------------|
| SCRUM-13 | POC scope & success criteria | Maria | To Do | L1 – infra |
| SCRUM-14 | ADR-0001: architecture & stack | Stelios | To Do | L1 – infra |
| SCRUM-15 | Repo skeleton | Kostas | To Do | L1 – infra: repo |
| SCRUM-16 | docker-compose | Kostas | To Do | L1 – infra: docker compose up |
| SCRUM-17 | CI skeleton | Kostas | To Do | L1 – infra: CI green on main |
| SCRUM-18 | DB schema & migrations | Dimitra | To Do | L1 – infra: Postgres + pgvector |
| SCRUM-19 | Test strategy | Sofia | To Do | L1 – infra: QA strategy/datasets |
| SCRUM-48 | Branch protection (needs Ilias's approval via Ntelias) | Kostas | To Do | L1 – infra: CI green on main |
| SCRUM-38 | QA dataset: 10 links + 5 PDFs | Sofia | To Do | L2 – core |
| SCRUM-39 | QA dataset: 5 screenshots + 3 voice clips | Aris | To Do | L3 / L4 |
| SCRUM-40 | QA dataset: 10 fixed search queries | Aris | To Do | L2 – core: top-3 search |
| SCRUM-41 | Q1: verify L1 infra | Sofia | To Do | L1 – infra |
| SCRUM-47 | Q7: pass/fail report per level by 21:00 | Sofia | To Do | L1–L5 |

### P2 — Core
| Jira | Ticket | Owner | Status | Success criterion |
|------|--------|-------|--------|-------------------|
| SCRUM-20 | API: create items (no free-text note type, PO decision) | Giorgos | To Do | L2 – ingestion <60s, ≥13/15 |
| SCRUM-21 | API: list, detail, retry | Giorgos | To Do | L2 – UI list/detail/search |
| SCRUM-22 | Worker skeleton & ingestion pipeline | Giorgos | To Do | L2 – ingestion <60s, ≥13/15 |
| SCRUM-23 | Link scraping | Giorgos | To Do | L2 – ≥13/15 ingest OK |
| SCRUM-24 | PDF text extraction | Giorgos | To Do | L2 – ≥13/15 ingest OK |
| SCRUM-27 | Categorization, tags & summary | Giorgos | To Do | L2 – category ≥8/10 |
| SCRUM-28 | Embeddings & indexes | Dimitra | To Do | L2 – top-3 search ≥8/10 |
| SCRUM-29 | Hybrid search API | Giorgos | To Do | L2 – top-3 search ≥8/10 |
| SCRUM-30 | Frontend skeleton & API client | Nikos | To Do | L2 – UI list/detail/search |
| SCRUM-31 | Web inbox dropzone (no free-text note field, PO decision) | Nikos | To Do | L2 – UI |
| SCRUM-32 | List & detail, with category filter (PO decision) | Nikos | To Do | L2 – UI list/detail/search |
| SCRUM-33 | Search UI (no short answer / filters in search, PO decision) | Nikos | To Do | L2 – top-3 search ≥8/10 |
| SCRUM-35 | Integration tests | Sofia | To Do | L2 – core |
| SCRUM-36 | E2E tests of the demo scenario | Aris | To Do | L2 – UI |
| SCRUM-37 | CI: integration & e2e stages | Kostas | To Do | L1 – CI green on main |
| SCRUM-42 | Q2: verify L2 core | Sofia | To Do | L2 – ≥13/15, <60s, category ≥8/10, UI |
| SCRUM-43 | Q3: verify L2 search | Aris | To Do | L2 – top-3 search ≥8/10 |

### P3 — OCR
| Jira | Ticket | Owner | Status | Success criterion |
|------|--------|-------|--------|-------------------|
| SCRUM-25 | OCR for screenshots | Giorgos | To Do | L3 – OCR ≥4/5 |
| SCRUM-44 | Q4: verify L3 OCR | Aris | To Do | L3 – OCR ≥4/5 |

### P4 — Whisper voice
| Jira | Ticket | Owner | Status | Success criterion |
|------|--------|-------|--------|-------------------|
| SCRUM-26 | Voice transcription (faster-whisper sidecar) | Giorgos | To Do | L4 – voice 3/3 |
| SCRUM-45 | Q5: verify L4 voice | Aris | To Do | L4 – voice 3/3 |

### P5 — Capture channel (Telegram bot, long polling)
| Jira | Ticket | Owner | Status | Success criterion |
|------|--------|-------|--------|-------------------|
| SCRUM-34 | Telegram bot | Giorgos | To Do (blocked: bot token approval) | L5 – Telegram end-to-end demo |
| SCRUM-46 | Q6: verify L5 Telegram | Aris | To Do | L5 – a link, file or voice note sent to the bot appears in the inbox end to end, with a successful demo |

## Open questions
- ~~Stack conflict Laravel vs FastAPI~~ resolved: Laravel (see above). SCRUM-28 still describes per-chunk embeddings; confirmed stack is one embedding per item, vector(1024) — left for Ntelias's stack fix.
- Category list: which predefined categories? (Maria / Ilias)
- AI provider: OpenAI vs local Ollama. Default for the POC is local/free (Ollama or fake providers); any paid API key needs approval via Ntelias.
- Telegram bot token: needs Ilias's approval via Ntelias.
- Branch protection: applying it needs Ilias's approval via Ntelias.

## Post-POC ideas
- Free-text note field / `text` type (PO decision 2026-12-16)
- LLM-generated short answer in search, and category/time filters inside search (PO decision 2026-12-16)
- Browser extension
- Login / multiple users / permissions
- Native mobile apps
- Viber/WhatsApp integrations
- Video processing, email attachments
- Cloud deployment, scaling, high availability
- User folders/organisation, sharing
