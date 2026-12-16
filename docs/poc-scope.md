# SecondBrain Dropzone — POC scope & success criteria

- Author: Maria (Product Owner)
- Stakeholder: Ilias
- Date: 2026-12-16
- Status: draft, pending Ilias's approval
- Related ADR: [ADR-0001](adr/0001-architecture-and-stack.md)

> **Deadline:** today, **16 Dec 2026, 21:00 Athens time**, for the **full** scope (all 5 levels). The team works non-stop.

## 0. Priority order
| Priority | Level | Content |
|---|---|---|
| 1 | Infra | Repo, CI, docker-compose with Postgres+pgvector |
| 2 | Core | Link + PDF ingestion, summary, categorisation, hybrid search, web UI |
| 3 | OCR | Screenshots / images |
| 4 | Whisper | Voice notes |
| 5 | Capture channel | One capture channel (Telegram bot with long polling, see ADR-0001) |

Each level starts once the previous one works; levels 1 and 2 are the minimum for success.

## 1. The problem
We all send messages to ourselves (Viber/WhatsApp) or leave dozens of open tabs with articles, recipes, movies and ideas that we never find again. The content comes in many formats (links, screenshots, voice notes, PDFs), and there is no single place where you can ask for it in your own words.

## 2. The idea
An inbox where you drop anything (a link, a screenshot, a voice note, a PDF). The system categorises it automatically, writes a summary, and lets you find it by asking in natural language, e.g. "find that article about databases I saved in November".

## 3. Users
- **Primary user:** Ilias himself (and in general anyone who saves many small things every day and wants to find them again).
- Used from desktop (web inbox) and from a phone / anywhere (capture channel).
- For the POC we assume **a single user** (single-user; the API is protected by a bearer token injected by the Vite proxy / nginx, see ADR-0001).

## 4. POC scope

### In scope
| # | Capability | Notes |
|---|------------|-------|
| 1 | Web inbox (dropzone) | Drag & drop a file, paste a link |
| 2 | Links / articles | Save the URL, scrape title & main text in the background |
| 3 | PDF | Text extraction with `pdftotext`; OCR if scanned |
| 4 | Images / screenshots | OCR (Greek + English) with tesseract |
| 5 | Voice notes / audio | Transcription with faster-whisper (Greek + English) |
| 6 | Automatic categorisation & tags | By a small local chat model in Ollama (~3B, `OLLAMA_CHAT_MODEL`), from a predefined category list + free tags |
| 7 | Automatic summary | 2–3 sentences, in the language of the content, from the Ollama chat model |
| 8 | Hybrid search | Keyword (Postgres full-text) + semantic (pgvector embeddings, bge-m3), combined with RRF; no filters and no LLM answer inside search |
| 9 | Natural-language queries | The query text is passed to hybrid search (no LLM query parsing in the POC) |
| 10 | Processing status | Each item shows pending / processing / ready / failed |
| 11 | Capture channel: **Telegram bot** (long polling) | Send the bot a link, photo, PDF or voice note and it appears in the inbox. A message containing a link counts as a link; plain text is not saved in the POC |
| 12 | Local execution | Everything starts with `docker compose up` |

### Out of scope for the POC
- **Browser extension** — moved to the post-POC list (see rationale below).
- Login / multiple users / permissions.
- Native mobile apps.
- Viber/WhatsApp integrations.
- Video processing, email attachments.
- Cloud deployment, scaling, high availability (local deployment is enough).
- User-managed folders/organisation, sharing.
- A `text` / note input field (PO decision).
- An LLM-generated answer in search results (PO decision).
- Filters inside search (PO decision); category filtering is offered on the inbox list via `GET /api/items?category=`.
- LLM query parsing.

### Capture channel decision: Telegram bot
Decided by Maria (PO) and Stelios (Architect): a **Telegram bot with long polling**. The browser extension goes on the post-POC list. Reasons:
1. **Covers every format:** from a phone you can send a link, a photo/screenshot, a PDF and a voice message. A browser extension mainly covers links/pages from a desktop browser.
2. **Matches the problem behaviour:** "I send a message to myself" becomes "I send a message to the bot".
3. **Less work & risk:** the bot runs as a simple long-polling service, with no public URL, no extension packaging/store and no special browser permissions.
4. The extension can be added later on top of the same API (`POST /api/items`).

The bot token comes only from the environment (`TELEGRAM_BOT_TOKEN` in `.env.example`, empty value), never from code or tickets. Ilias has not approved the token yet, so the capture ticket (SCRUM-34) is blocked on that approval.

## 5. User stories
| ID | Story |
|----|-------|
| US-1 | As a user, I want to drop a link into the web inbox so that the article is saved with its title and text. |
| US-2 | As a user, I want to upload a PDF so that I can find it later by its content. |
| US-3 | As a user, I want to upload a screenshot/image so that its text is read with OCR and becomes searchable. |
| US-4 | As a user, I want to upload a voice note so that it is transcribed and becomes searchable. |
| US-5 | As a user, I want every item to get a category, tags and a short summary automatically so that I can tell what it is at a glance. |
| US-6 | As a user, I want to see a list of what I saved, with processing status, category and summary. |
| US-7 | As a user, I want to ask in natural language (e.g. "that article about databases I saved in November") and find the right item among the top results. |
| US-8 | As a user, I want to filter my inbox list by category. |
| US-9 | As a user, I want to send the Telegram bot a link, photo, PDF or voice note and see it in the inbox. |
| US-10 | As a user, I want to see when processing failed and be able to retry. |

## 6. Success criteria (from Maria, Product Owner)
In priority order. At **21:00** each level is scored **pass/fail** with **QA evidence**. Levels **1 and 2 are the minimum** for the POC to count as successful.

### Level 1 — Infra
- [ ] `docker compose up` from a clean clone starts the app, the worker and Postgres+pgvector with no manual steps.
- [ ] CI runs lint + tests on every pull request (PR) and is green on `main`.
- [ ] No secrets in the repo; only `.env.example`.

### Level 2 — Core
- [ ] A URL or PDF dropped in the web UI becomes an item with extracted text, summary and category in **under 60 seconds**.
- [ ] At least **13 of 15** (10 links, 5 PDFs) ingest without error.
- [ ] The category is correct for at least **8 of 10** (judged by QA).
- [ ] Natural-language hybrid search (Greek + English) has the right item in the **top 3** for at least **8 of 10** queries.
- [ ] The UI shows the inbox list, item detail and search.

### Level 3 — OCR
- [ ] For **5 screenshots**, text is extracted and searchable, and at least **4** are found by a word they contain.

### Level 4 — Whisper
- [ ] For **3 clips** up to 1 minute, the transcript is stored and each clip is found by a spoken phrase.

### Level 5 — Capture channel
- [ ] A message with a link, file or voice note sent to the Telegram bot appears as an item in the inbox end to end, shown in a successful demo.

## 7. Demo script (about 10 minutes)
1. **Start:** `docker compose up`, open the web inbox at http://localhost:3000. (level 1)
2. **Link:** paste an article about databases. Watch `processing` → `ready`, with title, category "Technology", tags and summary. (US-1, US-5)
3. **PDF:** drop a recipe PDF. It becomes `ready` with category "Recipes". (US-2)
4. **Screenshot:** drop a screenshot with Greek text. Show the text produced by OCR. (US-3)
5. **Voice note:** upload a voice note about a movie. Show the transcript. (US-4)
6. **Telegram:** from a phone, send the bot a link, a photo and a voice note. They appear in the web inbox. (US-9, level 5; requires the approved bot token)
7. **List:** filter the list by category. (US-6, US-8)
8. **Search:** ask "find that article about databases I saved in November" — the right article appears in the top 3. Try 2–3 more queries from the list of 10. (US-7, level 2)
9. **Failure:** show a failed item (e.g. unreachable URL) with a "Retry" button. (US-10)
10. **Close:** pass/fail results per level (1–5) with QA evidence.

## 8. Open questions for Ilias
- Approval of the Telegram bot token (`TELEGRAM_BOT_TOKEN`) — blocks SCRUM-34.
- Do you want specific categories (e.g. Articles, Recipes, Movies/Series, Ideas, Work, Personal)?
