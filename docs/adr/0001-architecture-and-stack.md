# ADR-0001: Architecture & tech stack of SecondBrain Dropzone

- Status: accepted — the stack (Laravel + React) was set as binding by Ilias on 2026-12-16
- Date: 2026-12-16
- Decider: Stelios (Architect)

## Context
The POC (see [docs/poc-scope.md](../poc-scope.md)) is a personal inbox where the user drops links, PDFs, images/screenshots and voice notes. The system processes them in the background (scraping, text extraction, OCR, transcription), categorises them and writes a summary, and allows natural-language search with hybrid search (keyword + vector embeddings with pgvector). It also needs a capture channel: a Telegram bot with long polling was chosen (decision by Maria and Stelios).

Stack requirements:
- Runs locally with `docker compose up`.
- Good ecosystem for AI / OCR / audio tooling.
- A single place for data, full-text search and vectors (pgvector).
- Simple CI in GitHub Actions (lint + unit tests on every pull request).

## Decision
Details locked by Stelios (Architect), on top of Ilias's binding stack decision.

- **Stack (Ilias's decision, binding):** backend = **PHP Laravel** (API + Laravel queue workers for ingestion), frontend = **React**. **PostgreSQL + pgvector** stays.
- **Versions:** **PHP 8.3**, **Node 22**, database image **`pgvector/pgvector:pg17`**.
- **Monorepo** with `backend/` (PHP/Laravel) and `frontend/` (React + Vite, TypeScript).
- **Backend API:** Laravel REST API (`routes/api.php`). The same codebase serves the API, the queue workers and the Telegram bot.
- **Workers & queue:** Laravel queue workers (`php artisan queue:work`) in a separate container. Queue uses the **database driver** (`QUEUE_CONNECTION=database`) on the same PostgreSQL (`jobs`, `failed_jobs` tables). **No Redis.**
- **Ingestion pipeline:** `Bus::chain` of three jobs in order: **extract** → **summarize/categorize** → **embed**.
- **Item status values:** `pending` / `processing` / `ready` / `failed`; failures are recorded in the `error` column.
- **Content extraction (tools in the worker image):**
  - Links/articles: HTTP fetch + main-text extraction with a PHP readability library.
  - PDF: **`pdftotext`** (poppler-utils); if the text is almost empty (scanned), pages are rendered to images and OCR'd.
  - Images/screenshots: **`tesseract`** CLI (`ell` + `eng`).
  - Audio: **faster-whisper sidecar**, called by the Laravel job **over HTTP**.
- **LLM:** **Ollama**, local, with a small **~3B chat model** for summaries, categories/tags. The model is configurable via env, e.g. **`OLLAMA_CHAT_MODEL`**.
- **Categories (PO decision):** fixed list stored as slugs (`technology`, `recipes`, `movies-tv`, `ideas`, `work`, `personal`); display names only in the UI. The chat model must return one slug; after one retry an out-of-list answer falls back to `ideas` with a log warning, and the item still becomes `ready`.
- **Embeddings:** **`bge-m3`** in Ollama, used **for embeddings only** (1024 dimensions).
  - For tests: fake providers, so unit tests need neither Ollama nor network.
- **Database & search:** one embedding per item: column **`items.embedding vector(1024)`**. **There is no chunks table.**
  - Full-text search with `tsvector`/GIN and a custom FTS configuration **`unaccent` + `greek_stem` + `english_stem`**.
  - Vector search with an HNSW index (cosine).
  - Hybrid search is implemented in the database as the SQL function **`hybrid_search(query_text, query_embedding, limit, mode)`**, which combines keyword and vector results with **Reciprocal Rank Fusion (RRF)**.
  - No LLM query parsing in the POC: the `/api/search` endpoint embeds the query and calls `hybrid_search`.
- **API (PO decisions):** `GET /api/items` supports a `?category=` filter. There is no `text`/note input. Search has no LLM answer and no filters (post-POC).
- **Security / users:** **single user**, with a **bearer token** added by the **Vite proxy / nginx** to API calls. The token lives in env vars, never in frontend code or in the repo.
- **File storage:** local volume (`/data/uploads`) shared by API and worker.
- **Frontend:** React SPA with Vite (Node 22), calling the Laravel API through the proxy.
- **Capture channel:** **Telegram bot** in PHP, `php artisan telegram:poll` with long polling (no public URL needed), calling the same API. The token comes only from `TELEGRAM_BOT_TOKEN` (empty in `.env.example`); it is pending Ilias's approval.
- **Local execution:** `docker-compose.yml` with services: `db` (`pgvector/pgvector:pg17`), `api` (Laravel), `worker` (Laravel queue worker with tesseract + pdftotext), `whisper` (faster-whisper sidecar), `ollama`, `telegram-bot`, `frontend` (Vite/React, with proxy/nginx).
- **Migrations:** Laravel migrations (owned by Dimitra).
- **CI:** GitHub Actions — backend: **Laravel Pint** + **PHPUnit/Pest**; frontend: **ESLint** + **Vitest**; on every pull request. Later, integration tests with a `pgvector/pgvector:pg17` service container and e2e (Playwright).

Details and diagrams: [docs/architecture.md](../architecture.md).

## Alternatives considered
| Topic | Alternative | Why not for the POC |
|-------|-------------|---------------------|
| Backend | Python/FastAPI or Node.js | The architect's initial proposal; replaced by Ilias's binding decision for PHP Laravel |
| Queue | Laravel Horizon / Redis queue | Needs Redis; the database driver is enough for POC volume |
| Queue | Redis | Extra service; not needed for the POC |
| Vectors | Separate vector DB (Qdrant, Chroma) | A second data system; pgvector keeps metadata, full-text and vectors in one place and allows SQL filters |
| Transcription | whisper.cpp sidecar / OpenAI Whisper API | faster-whisper sidecar over HTTP was chosen (locked by Stelios) |
| OCR | Cloud OCR (Google Vision etc.) | Cost, keys; Tesseract supports Greek locally |
| Frontend | Next.js | SSR is not needed for an SPA calling an API; Vite + React is simpler |
| Channel | Browser extension | Post-POC list (see poc-scope.md); can be added later on top of the same API |
| Storage | MinIO/S3 | Overkill for a single-user local POC |

## Consequences
- Positive: one `docker compose up` starts everything; one data store (Postgres) for metadata, full-text, vectors and the queue; local models via Ollama with no per-call cost; tests without external services.
- Negative / risks:
  - The faster-whisper sidecar, Tesseract and Ollama (especially `bge-m3` and the LLM) need CPU/RAM; acceptable for the POC.
  - One embedding per item: very large PDFs/articles may lose detail; acceptable for the POC.
  - Changing the embedding model requires recomputing all vectors (migration).
  - **CPU latency:** extraction + chat model (summary/category) + embedding on CPU must stay under the **60 s** criterion (level 2). Measure it early, on the first end-to-end link/PDF ingestion.
  - Level 5 (Telegram) depends on Ilias approving the bot token.
