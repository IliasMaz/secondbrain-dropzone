# SecondBrain Dropzone

A single-user inbox. You drop a link, file, or note. The API stores it, a queue worker processes it, and you find it again later. This repository is the POC: a Laravel API and a React single-page app, run locally with Docker.

## Repository layout

| Path | What it is |
| --- | --- |
| `backend/` | Laravel REST API (PHP 8.3). Migrations live in `backend/database/migrations/`. |
| `frontend/` | React + Vite + TypeScript SPA. Product pages are added by the frontend work. The app calls relative `/api`. |
| `docs/` | Scope, guardrails, and architecture notes. |
| `qa/fixtures/` | Sample files for QA. |

## Links

- [Guardrails](docs/GUARDRAILS.md)
- [POC scope](docs/poc-scope.md)
- [Architecture](docs/architecture.md)
- [ADR-0001](docs/adr/0001-architecture-and-stack.md)
- [Backlog](board/BACKLOG.md)
- [CI](docs/ci.md)
- [Contributing](CONTRIBUTING.md)

## Local checks

Backend, from `backend/` after `composer install`:

```bash
composer test
```

Frontend, from `frontend/` after `npm ci` (Node 22):

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

Copy `backend/.env.example` and `frontend/.env.example` to `.env` in those folders. `API_TOKEN` in the examples is the placeholder `change-me`. Do not prefix it with `VITE_`. The Vite dev server reads it and attaches `Authorization: Bearer` when it proxies `/api`. The value is not embedded in the browser bundle.

## Quick start

Target machine: a Mac with 8 GB RAM, Docker Desktop, CPU only. In Docker Desktop, set memory to **5–6 GB**. Container limits add up to about 4.3 GB (Postgres 512 MB, API 256 MB, one queue worker 384 MB, Ollama 2 GB, Whisper 1 GB, frontend 128 MB, telegram-bot 32 MB). The API (`app`) and `worker` share the `uploads` volume. `telegram-bot` logs `token not set` and sleeps when `TELEGRAM_BOT_TOKEN` is empty.

From a clean clone:

```bash
cp .env.example .env
docker compose up --build
```

`.env.example` sets `API_TOKEN=change-me`. That placeholder is enough to boot. To use your own token, put the same value in `.env` and restart the `app`, `worker`, and `frontend` services. Do not commit `.env`.

No other manual steps. If `APP_KEY` is empty, the API container generates one on startup and runs migrations. The first start pulls the Ollama embedding model `bge-m3` (not baked into the image). Whisper uses the `base` model, int8, on CPU, downloaded on first transcription into a volume. Change the model with `WHISPER_MODEL` or `OLLAMA_MODEL` in `.env`.

Published ports are bound to `127.0.0.1` only:

| Service | URL |
| --- | --- |
| Frontend | http://127.0.0.1:3000 |
| API | http://127.0.0.1:8000 |
| API health | http://127.0.0.1:8000/api/health |
| Ollama | http://127.0.0.1:11434 |
| Whisper health | http://127.0.0.1:8001/health |

The frontend nginx server proxies `/api` to the Laravel app and adds `Authorization: Bearer <API_TOKEN>`.

First ingest (placeholder token from `.env.example`):

```bash
curl -s -X POST http://127.0.0.1:8000/api/items \
  -H "Authorization: Bearer change-me" \
  -H "Content-Type: application/json" \
  -d '{"url":"https://example.com"}'
```

Use the token that is actually in your `.env` if you changed it. The items route itself is added by the ingestion work.

Tests inside containers, once the stack is up:

```bash
docker compose exec app php artisan test
docker run --rm -v "$PWD/frontend:/app" -w /app node:22-bookworm sh -c "npm ci && npm test"
```

Host-side checks are in [docs/ci.md](docs/ci.md).

Troubleshooting:

- `docker compose up` is slow the first time because it builds images and `ollama pull bge-m3` downloads the model. Later starts reuse the volume.
- If the API exits while waiting for Postgres, give the `db` healthcheck a moment and run `docker compose up` again. Migrations retry for about a minute.
- If a port is already taken, stop the other process or change the host side of the mapping in `docker-compose.yml`. Every published port must stay on `127.0.0.1`.
- A 401 from the API means `API_TOKEN` in the request does not match the container. Restart `app` and `frontend` after changing `.env`.
- If Docker kills Ollama or Whisper, raise Docker Desktop memory toward 6 GB. Do not raise `OLLAMA_MAX_LOADED_MODELS` or `OLLAMA_NUM_PARALLEL` above 1 on an 8 GB Mac. The worker service runs one `queue:work` process.

## API endpoints

_Filled in by the backend tickets._

## Frontend dev server

_Filled in by the frontend tickets._

## Migrations and hybrid search

_Filled in by the database tickets._
