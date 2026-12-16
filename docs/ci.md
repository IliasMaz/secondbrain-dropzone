# CI

GitHub Actions workflow: [`.github/workflows/ci.yml`](../.github/workflows/ci.yml).

It runs on every pull request, and again on every push to `main`. Runners are GitHub-hosted `ubuntu-latest`. There is no paid coverage service. Coverage is uploaded as a workflow artifact.

Required status checks, in branch protection, are the job names:

- `backend`
- `frontend`
- `pr-rules`

`pr-rules` is skipped on a push to `main` because it only applies to pull requests. The other two jobs run for both triggers.

## One command locally

Backend (PHP 8.3, from `backend/`):

```bash
composer ci
```

That is Pint in test mode, then Pest with coverage. `composer lint` and `composer test` run the two halves. Coverage needs the `pcov` or `xdebug` extension.

Frontend (Node 22, from `frontend/`):

```bash
npm ci && npm run lint && npm run typecheck && npm test -- --coverage && npm run build
```

`npm run lint` is ESLint plus Prettier. The script names stay `lint`, `typecheck`, `test`, and `build`.

## backend

**When it runs:** every `pull_request`, and every push to `main`.

**What it enforces:**

- `composer install` from `composer.lock`
- Laravel Pint (`vendor/bin/pint --test`) with the `laravel` preset, `declare(strict_types=1)`, and ordered imports
- Pest, including the `/api/health` feature test, with a Clover coverage file
- A `pgvector/pgvector:pg17` service container on localhost port 5432

**How to read a red check:** open the job log. The failing step name is `Pint` or `Pest`. Download the `backend-coverage` artifact from the run summary when the Pest step produced `backend/coverage/clover.xml`. Clover is XML: each `<file>` has a `name`, and `<line num="…" count="0"/>` is a line that never ran.

**Common failures:**

| Log | Local fix |
| --- | --- |
| Pint prints a file path | `cd backend && vendor/bin/pint` then commit |
| Pest assertion failure | `cd backend && composer test` and fix the test or the code |
| `No application encryption key` | CI copies `.env.example` to `.env` and runs `php artisan key:generate`. Do the same locally |
| Database connection error | Export `DB_CONNECTION=pgsql` and the `DB_*` values from `.env.example`, with Postgres listening on `127.0.0.1:5432` |

## frontend

**When it runs:** every `pull_request`, and every push to `main`.

**What it enforces:**

- `npm ci` from `package-lock.json` on Node 22
- `npm run lint` (typescript-eslint strict, react-hooks, Prettier)
- `npm run typecheck` (`tsc -b`, strict mode)
- `npm test -- --coverage` (Vitest)
- `npm run build`

**How to read a red check:** open the job log for the failing step (`Lint`, `Typecheck`, `Test`, or `Build`). The `frontend-coverage` artifact is the `frontend/coverage` directory. Open `coverage/index.html` in a browser, or read `coverage/lcov.info`. A line marked `0` was not executed.

**Common failures:**

| Log | Local fix |
| --- | --- |
| ESLint error | `cd frontend && npm run lint` — ESLint prints the file and rule |
| Prettier would have written | `cd frontend && npx prettier --write .` then commit |
| `tsc` error | `cd frontend && npm run typecheck` |
| Vitest failure | `cd frontend && npm test` |
| `npm ci` lock mismatch | `cd frontend && npm install` and commit `package-lock.json` |

## pr-rules

**When it runs:** `pull_request` only. It does not run on a push to `main`.

**What it enforces:** three checks, and nothing else.

1. Branch name matches `^SCRUM-[0-9]+-[a-z0-9-]+$`.
2. Title matches `SCRUM-<n>: ...` and `<n>` is the same number as the branch.
3. Every commit subject in the pull request, excluding merge commits, starts with `SCRUM-<n>: ` using that same number. The range is the pull request base branch (`github.event.pull_request.base.ref`) through the head. A stacked pull request is not compared with `main`, so parent-ticket commits are not part of this check.

The Jira link and the acceptance-criteria checklist are in the pull request template. This job does not read the body.

Examples that pass:

- Branch `SCRUM-17-ci-skeleton`
- Title `SCRUM-17: add GitHub Actions CI`
- Commit `SCRUM-17: add the CI workflow and docs`

Examples that fail:

- Branch `feature/ci` (wrong pattern)
- Title `Add CI` or `SCRUM-15: add CI` on branch `SCRUM-17-ci-skeleton` (missing or mismatched key)
- Commit `fix tests` or `SCRUM-15: fix tests` on a `SCRUM-17-…` branch

**How to read a red check:** the log prints the branch, title, or commit subject that failed.

**Local fix:** rename the branch, edit the title, or rebase the commit subjects so each one starts with `SCRUM-<n>: `. Compare against the pull request base, not `main`, when the base is another ticket branch:

```bash
git log --no-merges --format=%s origin/<base-branch>..HEAD
```

## Naming rules

| Kind | Pattern | Example |
| --- | --- | --- |
| Branch | `SCRUM-<n>-<lowercase-slug>` | `SCRUM-16-docker-compose` |
| Pull request title | `SCRUM-<n>: <summary>` | `SCRUM-16: add the Docker Compose stack` |
| Commit subject | `SCRUM-<n>: <imperative summary>` | `SCRUM-16: add compose services` |

One ticket, one branch, one pull request. The number in the title and in every commit subject is the number in the branch name.
