# Database schema — SecondBrain Dropzone

Owned by Dimitra (DB Specialist). Stack per ADR-0001: PostgreSQL 17 + pgvector (`pgvector/pgvector:pg17`), Laravel migrations in `backend/database/migrations/`.

## Extensions

| Extension | Purpose |
|-----------|---------|
| `vector` | `items.embedding vector(1024)` (Ollama `bge-m3`) |
| `unaccent` | Accent-insensitive full-text search (used by SCRUM-28 FTS config) |

Enabled in migration `2026_12_16_180000_enable_vector_and_unaccent_extensions`.

## Tables

### `categories`

| Column | Type | Notes |
|--------|------|-------|
| `id` | `uuid` PK | default `gen_random_uuid()` |
| `slug` | `text` unique | CHECK `^[a-z0-9-]+$` |
| `name` | `text` | display name |
| `created_at` / `updated_at` | `timestamptz` | |

Seeded reference data (PO-locked, removed on migrate down):

| slug | name |
|------|------|
| `technology` | Technology |
| `recipes` | Recipes |
| `movies-tv` | Movies & TV |
| `ideas` | Ideas |
| `work` | Work |
| `personal` | Personal |

### `tags`

| Column | Type | Notes |
|--------|------|-------|
| `id` | `uuid` PK | default `gen_random_uuid()` |
| `name` | `text` | free-form tag |
| `created_at` / `updated_at` | `timestamptz` | |

Unique index on `lower(trim(name))` (case- and trim-insensitive).

### `item_tags`

| Column | Type | Notes |
|--------|------|-------|
| `item_id` | `uuid` | FK → `items(id)` ON DELETE CASCADE |
| `tag_id` | `uuid` | FK → `tags(id)` ON DELETE CASCADE |

Composite primary key `(item_id, tag_id)`. Index on `tag_id`.

### `items`

| Column | Type | Notes |
|--------|------|-------|
| `id` | `uuid` PK | default `gen_random_uuid()` |
| `type` | `text` | CHECK in `('link','pdf','image','audio')` — no `note`/text type |
| `status` | `text` NOT NULL | default `pending`; CHECK in `('pending','processing','ready','failed')` |
| `title` | `text` | nullable |
| `source_url` | `text` | required when `type = 'link'` |
| `file_path` | `text` | relative path under upload storage; nullable |
| `mime_type` | `text` | nullable |
| `raw_text` | `text` | extracted text / OCR / transcript |
| `summary` | `text` | nullable |
| `category_id` | `uuid` | FK → `categories(id)` ON DELETE SET NULL |
| `error` | `text` | failure message when `status = 'failed'` |
| `embedding` | `vector(1024)` | nullable until the embed job runs |
| `created_at` / `updated_at` | `timestamptz` | |

Btree indexes for list ordering / filters:

- `(created_at DESC)` — inbox newest-first
- `(status, created_at DESC)` — status-filtered lists
- `(category_id, created_at DESC)` — `GET /api/items?category=` newest-first (FK columns are not auto-indexed in Postgres)

No `users` / `user_id` (single-user POC). No `attachments` table. No `item_chunks` table — one embedding per item.

### Laravel queue tables

Shipped by the SCRUM-15 skeleton migration `0001_01_01_000002_create_jobs_table`: `jobs`, `job_batches`, `failed_jobs`. Not duplicated here.

## Search (SCRUM-28)

Added in a follow-up migration on branch `SCRUM-28-search-indexes`:

- Custom text search configuration `public.dz_mixed` (unaccent + `english_stem` / `greek_stem`)
- Generated `items.search_vector` + GIN index
- HNSW index on `items.embedding` (cosine, `m=16`, `ef_construction=64`)
- SQL function `hybrid_search(query_text, query_embedding, limit, mode)` with RRF (`k=60`)
