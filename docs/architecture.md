# Architecture — SecondBrain Dropzone

- Author: Stelios (Architect)
- Decision: [ADR-0001](adr/0001-architecture-and-stack.md)
- Scope: [docs/poc-scope.md](poc-scope.md)

## 1. Overview
PHP Laravel backend with separate processes (API, Laravel queue worker, Telegram bot), one PostgreSQL 17 + pgvector database that also holds the queue (database driver, no Redis), a faster-whisper sidecar, Ollama for the chat model and embeddings, and a React (Vite SPA) frontend. Stack per Ilias's binding decision and Stelios's locked details (ADR-0001). Everything runs locally with docker-compose.

## 2. Components

```mermaid
flowchart LR
  User((User))
  TG[Telegram]
  subgraph DockerCompose[docker-compose]
    FE[frontend<br/>React + Vite SPA<br/>proxy / nginx]
    BOT[telegram-bot<br/>PHP / Laravel<br/>long polling]
    API["app (REST API)<br/>PHP 8.3 Laravel"]
    Q[(postgres<br/>Laravel jobs table)]
    W[worker<br/>Laravel queue worker<br/>tesseract + pdftotext]
    DB[(postgres 17<br/>+ pgvector)]
    FS[(file volume<br/>/data/uploads)]
    OLL[ollama<br/>~3B chat model + bge-m3]
    WH[whisper sidecar<br/>faster-whisper HTTP]
  end
  WEB[Websites / articles]

  User --> FE
  User --> TG
  TG <--> BOT
  FE -->|REST /api + bearer token<br/>added by Vite proxy / nginx| API
  BOT -->|REST /api + bearer token| API
  API -->|store files| FS
  API -->|insert item pending| DB
  API -->|Bus::chain jobs| Q
  Q --> W
  W -->|read files| FS
  W -->|scraping| WEB
  W -->|HTTP| WH
  W -->|HTTP| OLL
  W -->|text, category, summary, embedding, status| DB
  API -->|hybrid_search| DB
  API -->|query embedding| OLL
```

| Component | Technology | Responsibility |
|-----------|------------|----------------|
| frontend | React + Vite (Node 22), TypeScript; Vite proxy / nginx | Dropzone (files/links), inbox list & item detail with status, natural-language search; proxy adds the bearer token |
| app (REST API) | PHP 8.3 Laravel | REST API: create items, upload, list (`?category=`), detail, retry, search; stores files and dispatches the job chain |
| queue | Laravel database queue (`jobs` table in PostgreSQL) | Ingestion job queue |
| worker | Laravel `queue:work` (with tesseract + pdftotext) | `Bus::chain`: extract → summarize/categorize → embed |
| telegram-bot | PHP (Laravel artisan command), long polling | Receives link/photo/PDF/voice note and sends it to the API |
| db | PostgreSQL 17 + pgvector (`pgvector/pgvector:pg17`) | Items (with `embedding vector(1024)`), categories, tags, `tsvector`, `hybrid_search()` function, jobs/status |
| file volume | Docker volume | Original files (PDF, images, audio) |
| chat model | Ollama, small ~3B model (`OLLAMA_CHAT_MODEL`) | Categorisation, tags, summary |
| embeddings | Ollama `bge-m3` (1024 dimensions), embeddings only | Vectors for items and queries |
| whisper | faster-whisper sidecar (HTTP), local | Audio transcription |
| OCR / PDF | tesseract CLI ell+eng and pdftotext in the worker image | Text from images/screenshots, scanned PDFs and PDFs |

## 3. Data flow: ingestion

```mermaid
sequenceDiagram
  autonumber
  actor U as User
  participant C as Web inbox / Telegram bot
  participant A as API
  participant F as File volume
  participant D as Postgres
  participant Q as Queue (Laravel jobs table)
  participant W as Laravel queue worker
  participant P as Tools (scraper, pdftotext, tesseract, faster-whisper, Ollama)

  U->>C: link / PDF / image / audio
  C->>A: POST /api/items (url or multipart file) + bearer token
  A->>A: detect type (link, pdf, image, audio)
  opt file
    A->>F: store original file
  end
  A->>D: INSERT item (status = pending)
  A->>Q: Bus::chain(extract, summarize/categorize, embed)
  A-->>C: 201 {id, status: pending}
  Q->>W: extract
  W->>D: status = processing
  W->>P: extract by type (readability PHP / pdftotext / tesseract CLI / faster-whisper sidecar)
  P-->>W: text (+ title)
  Q->>W: summarize/categorize
  W->>P: Ollama chat model: category, tags, summary
  Q->>W: embed
  W->>P: Ollama bge-m3: one embedding per item
  W->>D: store text, tsvector, category, summary, items.embedding
  W->>D: status = ready
  alt error in any job
    W->>D: status = failed + error
  end
  C->>A: GET /api/items (poll status)
  A-->>C: list with status / category / summary
```

Item statuses: `pending → processing → ready | failed`. `POST /api/items/{id}/retry` re-dispatches the chain for a `failed` item.

## 4. Data flow: search

```mermaid
sequenceDiagram
  autonumber
  actor U as User
  participant FE as Frontend
  participant A as API
  participant E as Ollama (bge-m3)
  participant D as Postgres + pgvector

  U->>FE: "find that article about databases I saved in November"
  FE->>A: GET /api/search?q=&mode=&limit=
  A->>E: embed query text
  E-->>A: query_embedding vector(1024)
  A->>D: SELECT * FROM hybrid_search(query_text, query_embedding, limit, mode)
  Note over D: keyword (tsvector, unaccent+greek_stem+english_stem)<br/>+ vector (cosine, HNSW), combined with RRF
  D-->>A: ranked items
  A-->>FE: { data: [{ item, score }] }
  FE-->>U: result list
```

RRF: for each result, `score = sum 1 / (k + rank_i)` with `k = 60`, where `rank_i` is its rank in the keyword list and in the vector list. Per PO decision there is no LLM answer and no filters inside search (post-POC).

`GET /api/search?q=&mode=&limit=`: `q` is required (max 2000 chars); `limit` defaults to 20 (range 1–100); `mode` is `hybrid`, `keyword` or `vector` (default `hybrid`). Response: `{ data: [{ item, score }] }`. Degraded behavior: if query embedding fails, `mode=hybrid` falls back to keyword-only and logs a warning, and `mode=vector` returns 503.

## 5. Data model (owned by Dimitra)
- `items`: `id` (UUID), `type` (link | pdf | image | audio), `source_url`, `file_path`, `mime_type`, `title`, `raw_text`, `summary`, `category_id`, `status` (pending | processing | ready | failed), `error`, `search_vector tsvector`, `embedding vector(1024)`, `created_at`, `updated_at`.
- Item `type` is derived from the server-side MIME type (finfo). `video/webm` is accepted and stored as `audio`, because audio-only WebM is often detected as video. The upload limit is 20 MB (`UPLOAD_MAX_KILOBYTES=20480`), and nginx and PHP limits must allow it.
- `categories`: `id`, `slug`, `name`. Seeded with the fixed PO list (slugs `technology`, `recipes`, `movies-tv`, `ideas`, `work`, `personal`; display names only in the UI). The chat model must pick exactly one slug; after one retry, an out-of-list answer falls back to `ideas` (logged as a warning, item does not fail). The DB and API use slugs only.
- `tags` / `item_tags`: many-to-many.
- No chunks table: one embedding per item in `items.embedding`.
- Laravel queue tables: `jobs`, `failed_jobs`.
- Indexes (SCRUM-28): GIN on `search_vector` with the custom text search configuration (unaccent + greek_stem + english_stem), HNSW on `embedding`; btree on `created_at`, `status`, `category_id`.
- SQL function (SCRUM-28): `hybrid_search(query_text, query_embedding, limit, mode)` with RRF.

## 6. API (initial contract)
All `/api/*` endpoints require `Authorization: Bearer <token>` for the single user; the token is added by the Vite proxy / nginx.

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/items` | Create an item from `url` or a file (multipart) |
| GET | `/api/items` | Paginated list (`?page=N`), optional `?category=` filter |
| GET | `/api/items/{id}` | Item detail (text, summary, tags, status, error) |
| POST | `/api/items/{id}/retry` | Retry processing for a `failed` item |
| GET | `/api/search?q=&mode=&limit=` | Natural-language hybrid search; calls `hybrid_search()` |
| GET | `/api/categories` | List of categories |
| GET | `/api/health` | Health check |

## 7. Repo structure (Sprint 0 target)
```
backend/                  # Laravel (PHP 8.3)
  app/Http/Controllers/Api/   # REST API
  app/Jobs/                   # Extract, SummarizeCategorize, Embed jobs
  app/Services/               # Ollama chat, embeddings, OCR, transcription, scraper, Telegram
  app/Services/Search/        # calls hybrid_search()
  app/Models/                 # Eloquent models
  database/migrations/        # Laravel migrations
  tests/                      # PHPUnit/Pest
frontend/                 # Vite + React + TypeScript (Node 22)
  src/
  tests/                      # Vitest
whisper/                  # faster-whisper sidecar (HTTP)
docker-compose.yml
.env.example              # variable names only, empty secret values (e.g. TELEGRAM_BOT_TOKEN=)
.github/workflows/ci.yml  # Pint + PHPUnit/Pest, ESLint + Vitest
```

## 8. Configuration (environment variables)
`DB_CONNECTION=pgsql`, `DB_HOST`, `DB_DATABASE`, `DB_USERNAME`, `DB_PASSWORD`, `QUEUE_CONNECTION=database`, `APP_KEY`, `UPLOAD_DIR`, `OLLAMA_BASE_URL`, `OLLAMA_CHAT_MODEL`, `OLLAMA_EMBED_MODEL=bge-m3`, `WHISPER_BASE_URL`, `WHISPER_MODEL`, `OCR_LANGS`, `API_TOKEN`, `TELEGRAM_BOT_TOKEN`. Secrets are provided only via `.env` (outside git) or GitHub Secrets.
