# Contributing

One Jira ticket, one branch, one pull request. The project key is `SCRUM` on [liakooras.atlassian.net](https://liakooras.atlassian.net).

Do not push to `main`. Do not skip or disable tests to make CI pass. Secrets stay in `.env` (never committed) or in GitHub Actions secrets.

## Names

| Kind | Rule | Example |
| --- | --- | --- |
| Branch | `SCRUM-<n>-<lowercase-slug>` | `SCRUM-15-repo-skeleton` |
| Title | `SCRUM-<n>: <summary>` with the same `<n>` | `SCRUM-15: Repo skeleton (Laravel backend + React frontend)` |
| Commit subject | starts with `SCRUM-<n>: ` | `SCRUM-15: add health endpoint` |

Jira link for the body: `https://liakooras.atlassian.net/browse/SCRUM-<n>`.

## Checks before merge

Required status checks:

- `backend`
- `frontend`
- `pr-rules`

Plus one approving review. Squash merge only.

What each check does, when it runs, and how to fix a red run: [docs/ci.md](docs/ci.md).

## Run the same checks locally

Backend (PHP 8.3), from `backend/`:

```bash
composer ci
```

Frontend (Node 22), from `frontend/`:

```bash
npm ci && npm run lint && npm run typecheck && npm test -- --coverage && npm run build
```

`npm run lint`, `npm run typecheck`, `npm test`, and `npm run build` are the frontend scripts CI calls. `npm test -- --coverage` adds the coverage report CI uploads.

## Docker

Local stack: `cp .env.example .env` then `docker compose up --build`. Details, URLs, and the first-ingest curl are in the README quick start.

On an 8 GB Mac, set Docker Desktop memory to 5–6 GB. The first start pulls the Ollama model `bge-m3`. Whisper defaults to the `base` model on CPU. Run backend tests in the API container with `docker compose exec app php artisan test`.
