# HTTP API — search

`GET /api/search` requires `Authorization: Bearer <API_TOKEN>`.

Query parameters:

| Param | Default | Notes |
|-------|---------|--------|
| `q` | required | Raw query text, at most 2000 characters. Longer queries are `422`. It is not parsed by an LLM. |
| `limit` | `20` | Integer 1–100. |
| `mode` | `hybrid` | `hybrid`, `keyword`, or `vector`. |

`hybrid` and `vector` embed `q` with `App\Contracts\EmbeddingProvider` (1024 floats, bge-m3 when `EMBEDDING_PROVIDER=ollama`, implemented by SCRUM-22) and pass the vector to Postgres as a pgvector literal (`[f1,...,f1024]`) bound with `?::vector`. `keyword` does not call the embedding provider; `query_embedding` is NULL.

The API calls `hybrid_search(query_text, query_embedding, limit, mode)` as defined in SCRUM-28 (RRF k=60). Only `ready` items are returned.

```json
{
  "data": [
    {
      "item": {
        "id": "uuid",
        "type": "link",
        "status": "ready",
        "title": "Databases weekly",
        "summary": "...",
        "category": "technology",
        "tags": ["postgres"],
        "source_url": "https://example.com/a",
        "error": null,
        "created_at": "2026-12-16T18:00:00+00:00"
      },
      "score": 0.032786
    }
  ]
}
```

`category` is the category slug (`technology`, `recipes`, `movies-tv`, `ideas`, `work`, `personal`) or `null`.

Validation errors are `422` `{ "message", "errors" }`.

If embedding fails or the vector is not 1024 floats, `mode=hybrid` logs a warning and continues as `keyword` (NULL embedding). `mode=vector` returns `503` `{ "message": "Embedding is unavailable." }`. `mode=keyword` does not call the embedding provider.
