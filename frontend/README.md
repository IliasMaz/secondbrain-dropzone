# Frontend

React + Vite + TypeScript SPA for the SecondBrain Dropzone inbox. The inbox dropzone adds a PDF, image, audio file, or a link, and the list below it shows saved items. Item detail is at `/items/:id`. Search is still a placeholder. The app calls relative `/api` paths. In local dev, the Vite server proxies those requests to Laravel and adds the bearer token from `API_TOKEN` (see `.env.example`). Do not prefix that variable with `VITE_`.

Requires Node.js 22 (`nvm use` reads `.nvmrc`).

## Setup

```bash
cd frontend
npm ci
cp .env.example .env
```

## Scripts

```bash
npm run dev         # http://127.0.0.1:5173
npm run lint        # ESLint and Prettier
npm run typecheck
npm test            # Vitest, one run
npm run build
```

CI runs `npm run lint`, `npm run typecheck`, `npm test -- --coverage`, and `npm run build`.

## Routes

| Path         | Page        |
| ------------ | ----------- |
| `/`          | Inbox       |
| `/items/:id` | Item detail |
| `/search`    | Search      |

Any other path renders Not found. The header links to Inbox and Search on every page.

The inbox page accepts one PDF, JPEG, PNG, WebP, GIF, or audio file (MP3, WAV, MP4, WebM, Ogg, AAC, or M4A), up to 20480 KB, or an `http`/`https` link of at most 2048 characters. Audio-only `.webm` files labeled `video/webm` are accepted too. Those limits match the API. It posts `multipart/form-data` to `POST /api/items` with either `file` or `url`. There is no free-text note field. A successful create calls `onCreated` and refreshes the list.

The list calls `GET /api/items?page=N&category=<slug>`. The category select offers All plus the six slugs; visible labels come from `CATEGORIES` in `src/api/types.ts`. A null category is shown as "Not categorized yet". Each row shows type, title (or `source_url`, otherwise "Untitled"), a status badge (`pending`, `processing`, `ready`, `failed`), category, summary, `created_at`, and tag names when the payload includes `tags`. Previous and Next follow `links.prev` / `links.next` and request the adjacent page through the client. The list polls every 3 seconds while any visible item is `pending` or `processing`, and stops otherwise.

Item detail calls `GET /api/items/{id}` and shows the title, status, category, summary, `content` (extracted text or transcript), the `error` string when status is `failed`, and the original `source_url` when it is an http(s) URL. It uses the same 3-second poll. Failed items, on the list and the detail page, have a Retry button that posts `POST /api/items/{id}/retry` and then reloads. Failures surface `ApiError` (`message`, or the first 422 field error).

## API client

`src/api/client.ts` wraps `fetch` for create, list, detail, retry, and search. Category slugs and `categoryLabel` live in `src/api/types.ts`. The client only uses relative `/api` paths.
