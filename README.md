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

## API endpoints

_Filled in by the backend tickets._

## Frontend dev server

_Filled in by the frontend tickets._

## Migrations and hybrid search

_Filled in by the database tickets._
