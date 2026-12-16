# Ingestion configuration

The worker reads these environment variables (the same names docker-compose injects):

| Variable | Default | Use |
|----------|---------|-----|
| `OLLAMA_BASE_URL` | `http://127.0.0.1:11434` | Ollama origin, no path |
| `OLLAMA_CHAT_MODEL` | `llama3.2:3b` | Summary and category |
| `OLLAMA_EMBED_MODEL` | `bge-m3` | Embeddings, 1024 dimensions |
| `EMBEDDING_PROVIDER` | `ollama` | `ollama` or `fake`. Tests set `fake` |
| `WHISPER_BASE_URL` | `http://127.0.0.1:8001` | Audio is posted to `{WHISPER_BASE_URL}/transcribe` |

Category slugs stored on the item are `technology`, `recipes`, `movies-tv`, `ideas`, `work`, and `personal`. An answer that is still not one of those after one chat retry is stored as `ideas`. Tags are rows in `tags` / `item_tags`, not a JSON column. Item ids are UUIDs.

## `POST /api/items`

Requires `Authorization: Bearer <API_TOKEN>`. Send exactly one of `url` or `file` (multipart). A note or `text` field is not accepted. Neither or both is `422` `{ "message", "errors" }`.

The item id is a UUID. `category` is a slug or `null`. `tags` is a list of names from `item_tags` (empty until the pipeline runs).

```json
{
  "data": {
    "id": "6f1c2b3a-4d5e-6789-abcd-ef0123456789",
    "type": "link",
    "status": "pending",
    "title": null,
    "summary": null,
    "category": null,
    "tags": [],
    "source_url": "https://example.com/article",
    "error": null,
    "created_at": "2026-12-16T18:00:00+00:00"
  }
}
```

Response status is `202`. The ingestion chain is queued. Files are stored on the `uploads` disk. The stored extension comes from the detected MIME type, not the client filename. Max size is `UPLOAD_MAX_KILOBYTES` (default 20480).

Accepted file types: `application/pdf` (type `pdf`); `image/jpeg`, `image/png`, `image/webp`, `image/gif` (type `image`); `audio/mpeg`, `audio/wav`, `audio/x-wav`, `audio/mp4`, `audio/webm`, `audio/ogg`, `audio/aac`, `audio/x-m4a` (type `audio`). A file detected as `video/webm` is also type `audio` and is transcribed the same way as `audio/webm`.

## Timeouts

Each pipeline job has `$timeout = 180`. A chat call times out at 60 seconds and runs at most twice (the category retry). Whisper times out at 120 seconds. `DB_QUEUE_RETRY_AFTER` defaults to 200 so the database queue does not retry a job that is still running.
