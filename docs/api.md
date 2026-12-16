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

## Timeouts

Each pipeline job has `$timeout = 180`. A chat call times out at 60 seconds and runs at most twice (the category retry). Whisper times out at 120 seconds. `DB_QUEUE_RETRY_AFTER` defaults to 200 so the database queue does not retry a job that is still running.
