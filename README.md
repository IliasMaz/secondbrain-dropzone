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

The Compose stack lands in SCRUM-16. On this branch, start the API and the SPA on the host (see [Run the app](#run-the-app)). When Compose is available, `docker compose up` is local only and every published port is bound to `127.0.0.1`.

## Run the app

Set `API_TOKEN` before you start. Generate one and put the same value in `backend/.env` and `frontend/.env`:

```bash
openssl rand -hex 32
```

`API_TOKEN` and `DB_PASSWORD` are empty in the example files. Fill them in `.env` only. Do not commit `.env`.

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

Dev server: http://127.0.0.1:5173

The dev server proxies `/api` to the API and adds `Authorization: Bearer` from `API_TOKEN`. The token is not written into the browser bundle. Routes: `/` (Inbox), `/items/:id` (Item detail), `/search` (Search). Any other path is not found.

### Lint and tests

Backend, from `backend/`:

```bash
composer test
vendor/bin/pint --test
```

Frontend, from `frontend/`:

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

## Links

- [POC scope](docs/poc-scope.md)
- [Architecture decision records](docs/adr/)
- [Architecture](docs/architecture.md)
- [CI](docs/ci.md)
- [Contributing](CONTRIBUTING.md)
