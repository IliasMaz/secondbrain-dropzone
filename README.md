# SecondBrain Dropzone

SecondBrain Dropzone is a personal inbox. You save a link, a PDF, a screenshot, or a voice note. The service stores the item, reads the text (including OCR for screenshots and transcription for voice notes), assigns a category, and writes a short summary. You find it later with hybrid search: keyword plus vector, in Greek and English. A Telegram capture channel can drop items into the same inbox.

Items are a URL or a file. There is no separate text-note field.

## Stack

- Laravel API and one queue worker (PHP 8.3)
- React, Vite, and TypeScript (Node 22)
- PostgreSQL 17 with pgvector
- Ollama embeddings (`bge-m3`) and a small chat model
- faster-whisper for transcription
- Docker Compose for the local stack

## Quick start

Local only. Every published port is bound to `127.0.0.1`.

On a Mac with 8 GB RAM, set Docker Desktop memory to 6 GB. Container limits total about 5.3 GB: Postgres 512 MB, API 256 MB, one queue worker 384 MB, Ollama 3 GB, Whisper 1 GB, frontend 128 MB, and the Telegram capture service 32 MB. Ollama keeps one model loaded (`OLLAMA_MAX_LOADED_MODELS=1`, `OLLAMA_NUM_PARALLEL=1`).

From a clean clone:

```bash
cp .env.example .env
openssl rand -hex 32
```

Put that value in `.env` as `API_TOKEN`. `API_TOKEN` and `DB_PASSWORD` are empty in `.env.example`. Compose starts Postgres with a local default password when `DB_PASSWORD` is empty. Do not commit `.env`.

```bash
docker compose up --build
```

If `APP_KEY` is empty, the API container generates one and runs migrations. The first start pulls two Ollama models that are not baked into the image: `bge-m3` for embeddings and `llama3.2:3b` for summaries and categories. Whisper uses the `base` model, int8, on CPU, and downloads it on first transcription.

| Service | URL |
| --- | --- |
| Frontend | http://127.0.0.1:3000 |
| API | http://127.0.0.1:8000 |
| API health | http://127.0.0.1:8000/api/health |
| Ollama | compose network only, `http://ollama:11434` (no host port) |
| Whisper health | http://127.0.0.1:8001/health |

The frontend nginx server proxies `/api` to the API and adds `Authorization: Bearer <API_TOKEN>`. Uploads are limited to 20 MB. The API (`app`) and the worker share the `uploads` volume. When `TELEGRAM_BOT_TOKEN` is empty, that service logs `token not set` and sleeps.

First ingest, using the token from your `.env`:

```bash
curl -s -X POST http://127.0.0.1:8000/api/items \
  -H "Authorization: Bearer $API_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"url":"https://example.com"}'
```

The items route is added by the ingestion work.

Tests inside containers, once the stack is up:

```bash
docker compose exec app php artisan test
docker run --rm -v "$PWD/frontend:/app" -w /app node:22-bookworm sh -c "npm ci && npm test"
```

Host-side checks are in [docs/ci.md](docs/ci.md).

Troubleshooting:

- The first `docker compose up` is slow because it builds images and pulls `bge-m3` and `llama3.2:3b`. Later starts reuse the volume.
- If the API exits while waiting for Postgres, run `docker compose up` again. Migrations retry for about a minute.
- If a port is already taken, stop the other process. Keep the host side of every mapping on `127.0.0.1`.
- A 401 means the request token does not match `API_TOKEN` in the API container. Set the variable and restart `app` and `frontend`.
- If Docker stops Ollama, keep Docker Desktop at 6 GB. Do not raise `OLLAMA_MAX_LOADED_MODELS` or `OLLAMA_NUM_PARALLEL` above 1. The worker runs one `queue:work` process.

## Run the app

You can also run the API and the SPA on the host. `API_TOKEN` is empty by default. You must generate one and put the same value in `backend/.env` and `frontend/.env`. `DB_PASSWORD` is empty by default too; set it to your local Postgres password. Do not commit `.env`.

```bash
openssl rand -hex 32
```

Postgres must already be running and must match `DB_HOST`, `DB_PORT`, `DB_DATABASE`, and `DB_USERNAME`. Set `DB_PASSWORD` to that database's password.

### Backend

```bash
cd backend
cp .env.example .env
composer install
php artisan key:generate
php artisan migrate
php artisan serve
```

API: http://127.0.0.1:8000

Health check (no token): http://127.0.0.1:8000/api/health

### Frontend

```bash
cd frontend
cp .env.example .env
npm ci
npm run dev
```

Dev server: http://127.0.0.1:5173. It proxies `/api` and adds the bearer token. The token is not written into the browser bundle.

### Lint and tests

Backend, from `backend/`:

```bash
composer ci
```

`composer lint` and `composer test` run the two halves.

Frontend, from `frontend/`:

```bash
npm ci && npm run lint && npm run typecheck && npm test -- --coverage && npm run build
```

## Links

- [POC scope](docs/poc-scope.md)
- [Architecture decision records](docs/adr/)
- [Architecture](docs/architecture.md)
- [CI](docs/ci.md)
- [Contributing](CONTRIBUTING.md)
