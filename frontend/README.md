# Frontend

React + Vite + TypeScript SPA for the SecondBrain Dropzone inbox. The inbox dropzone adds a PDF, image, audio file, or a link. Item detail and search are still placeholders. The app calls relative `/api` paths. In local dev, the Vite server proxies those requests to Laravel and adds the bearer token from `API_TOKEN` (see `.env.example`). Do not prefix that variable with `VITE_`.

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

The inbox page accepts one PDF, JPEG, PNG, WebP, GIF, or audio file (MP3, WAV, MP4, WebM, Ogg, AAC, or M4A), up to 20480 KB, or an `http`/`https` link of at most 2048 characters. Audio-only `.webm` files labeled `video/webm` are accepted too. Those limits match the API. It posts `multipart/form-data` to `POST /api/items` with either `file` or `url`. There is no free-text note field. A successful create calls `onCreated` so a later list can refresh.

## API client

`src/api/client.ts` wraps `fetch` for create, list, detail, retry, and search. Category slugs and `categoryLabel` live in `src/api/types.ts`. The client only uses relative `/api` paths.
