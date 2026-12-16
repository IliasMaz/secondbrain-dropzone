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
| `category_id` | `uuid` nullable | FK → `categories(id)` ON DELETE RESTRICT; null while pending/processing; no default |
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

Migration `2026_12_16_181000_add_search_indexes_and_hybrid_search`:

### Text search configuration `public.dz_mixed`

- `COPY = simple`
- `asciiword`, `asciihword`, `hword_asciipart` → `unaccent`, `english_stem`
- `word`, `hword`, `hword_part` → `unaccent`, `greek_stem`

### `items.search_vector`

Generated stored `tsvector`:

```sql
setweight(to_tsvector('public.dz_mixed'::regconfig, coalesce(title,'')), 'A')
|| setweight(to_tsvector('public.dz_mixed'::regconfig, coalesce(summary,'')), 'B')
|| setweight(to_tsvector('public.dz_mixed'::regconfig, left(coalesce(raw_text,''), 500000)), 'C')
```

`left(..., 500000)` avoids the 1MB tsvector limit on huge PDFs.

Indexes:

- GIN on `search_vector`
- HNSW on `embedding` using `vector_cosine_ops` with `(m = 16, ef_construction = 64)`

### `hybrid_search(query_text, query_embedding, result_limit, mode)`

Returns `(item_id, keyword_rank, semantic_rank, score)`.

- Modes: `hybrid` | `keyword` | `vector` (other modes return no rows)
- Only `status = 'ready'` items
- Keyword leg: `websearch_to_tsquery('public.dz_mixed', query_text)`, top 50 by `ts_rank_cd`
- Vector leg (when `query_embedding` is not null and mode is `hybrid`/`vector`): top 50 by `embedding <=> query_embedding`
- Fusion: Reciprocal Rank Fusion with `k = 60`
- Ordered by `score DESC`, then `created_at DESC`, then `id`

EmbeddingProvider / Ollama HTTP client / embed queue job are owned by the backend (Giorgos, SCRUM-22), not this migration.
