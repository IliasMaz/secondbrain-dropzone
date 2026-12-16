# Αρχιτεκτονική — SecondBrain Dropzone

- Συντάκτης: Στέλιος (Architect)
- Απόφαση: [ADR-0001](adr/0001-architecture-and-stack.md)
- Scope: [docs/poc-scope.md](poc-scope.md)

## 1. Επισκόπηση
Μονολιθικό backend σε Python με ξεχωριστά processes (API, worker, Telegram bot), μία βάση PostgreSQL + pgvector, Redis ως ουρά, και frontend σε Next.js. Όλα τρέχουν τοπικά με docker-compose.

## 2. Components

```mermaid
flowchart LR
  User((Χρήστης))
  TG[Telegram]
  subgraph DockerCompose[docker-compose]
    FE[frontend<br/>Next.js]
    BOT[telegram-bot<br/>python-telegram-bot<br/>long polling]
    API[api<br/>FastAPI]
    Q[(redis<br/>RQ queue)]
    W[worker<br/>RQ worker<br/>ingestion pipeline]
    DB[(postgres 16<br/>+ pgvector)]
    FS[(file volume<br/>/data/uploads)]
    OLL[ollama<br/>προαιρετικό]
  end
  subgraph Providers[Πάροχοι AI]
    LLM[LLM<br/>OpenAI ή Ollama]
    EMB[Embeddings<br/>OpenAI ή Ollama]
    WH[faster-whisper<br/>τοπικά]
    OCR[Tesseract OCR<br/>τοπικά]
  end
  WEB[Ιστότοποι / άρθρα]

  User --> FE
  User --> TG
  TG <--> BOT
  FE -->|REST /api| API
  BOT -->|REST /api| API
  API -->|αποθήκευση αρχείων| FS
  API -->|insert item pending| DB
  API -->|enqueue job| Q
  Q --> W
  W -->|ανάγνωση αρχείων| FS
  W -->|scraping| WEB
  W --> WH
  W --> OCR
  W --> LLM
  W --> EMB
  W -->|κείμενο, κατηγορία, περίληψη, vectors, status| DB
  LLM -.-> OLL
  EMB -.-> OLL
  API -->|hybrid search| DB
  API -->|ανάλυση ερωτήματος + απάντηση| LLM
  API -->|embedding ερωτήματος| EMB
```

| Component | Τεχνολογία | Ευθύνη |
|-----------|------------|--------|
| frontend | Next.js, React, TypeScript | Dropzone (αρχεία/links/κείμενο), λίστα & λεπτομέρεια items με status, αναζήτηση σε φυσική γλώσσα, φίλτρα |
| api | FastAPI | REST API: δημιουργία items, upload, λίστα, λεπτομέρεια, retry, αναζήτηση· αποθηκεύει αρχεία και βάζει jobs στην ουρά |
| redis | Redis 7 | Ουρά RQ |
| worker | Python, RQ | Pipeline επεξεργασίας: extract → enrich → embed → index |
| telegram-bot | python-telegram-bot | Λαμβάνει link/κείμενο/φωτογραφία/PDF/φωνητικό και τα στέλνει στο API |
| db | PostgreSQL 16 + pgvector | Items, κείμενο, κατηγορίες, tags, `tsvector`, embeddings, jobs/status |
| file volume | Docker volume | Αρχικά αρχεία (PDF, εικόνες, ήχος) |
| LLM | OpenAI `gpt-4o-mini` ή Ollama | Κατηγοριοποίηση, tags, περίληψη, ανάλυση ερωτήματος, σύντομη απάντηση |
| Embeddings | OpenAI `text-embedding-3-small` ή Ollama `nomic-embed-text` | Vectors για περιεχόμενο και ερωτήματα |
| Whisper | faster-whisper (τοπικά) | Transcription ήχου |
| OCR | Tesseract ell+eng (τοπικά) | Κείμενο από εικόνες/screenshots και σκαναρισμένα PDF |

## 3. Ροή δεδομένων: ingestion

```mermaid
sequenceDiagram
  autonumber
  actor U as Χρήστης
  participant C as Web inbox / Telegram bot
  participant A as API
  participant F as File volume
  participant D as Postgres
  participant Q as Redis (RQ)
  participant W as Worker
  participant P as Πάροχοι (scraper, OCR, Whisper, LLM, Embeddings)

  U->>C: link / PDF / εικόνα / ήχος / κείμενο
  C->>A: POST /api/items (url ή multipart αρχείο)
  A->>A: εντοπισμός τύπου (link, pdf, image, audio, note)
  opt αρχείο
    A->>F: αποθήκευση αρχικού αρχείου
  end
  A->>D: INSERT item (status = pending)
  A->>Q: enqueue ingest(item_id)
  A-->>C: 201 {id, status: pending}
  Q->>W: ingest(item_id)
  W->>D: status = processing
  W->>P: extract ανά τύπο (trafilatura / pypdf / Tesseract / faster-whisper)
  P-->>W: κείμενο (+ τίτλος)
  W->>P: LLM: κατηγορία, tags, περίληψη
  W->>P: Embeddings: chunks → vectors
  W->>D: αποθήκευση κειμένου, tsvector, κατηγορίας, περίληψης, embeddings
  W->>D: status = ready
  alt σφάλμα
    W->>D: status = failed + μήνυμα σφάλματος
  end
  C->>A: GET /api/items (polling status)
  A-->>C: λίστα με status / κατηγορία / περίληψη
```

Καταστάσεις item: `pending → processing → ready | failed`. Το `POST /api/items/{id}/retry` ξαναβάζει ένα `failed` item στην ουρά.

## 4. Ροή δεδομένων: αναζήτηση

```mermaid
sequenceDiagram
  autonumber
  actor U as Χρήστης
  participant FE as Frontend
  participant A as API
  participant L as LLM
  participant E as Embeddings
  participant D as Postgres + pgvector

  U->>FE: «βρες μου εκείνο το άρθρο για databases που είχα σώσει τον Νοέμβριο»
  FE->>A: POST /api/search {query}
  A->>L: ανάλυση ερωτήματος
  L-->>A: {topic: "databases", type: link, date_from: 2026-11-01, date_to: 2026-11-30}
  par Keyword
    A->>D: full-text search (tsvector, ts_rank) + φίλτρα
    D-->>A: top-K keyword
  and Semantic
    A->>E: embedding του θέματος/ερωτήματος
    E-->>A: vector
    A->>D: vector search (cosine, HNSW) + φίλτρα
    D-->>A: top-K semantic
  end
  A->>A: Reciprocal Rank Fusion (RRF)
  opt
    A->>L: σύντομη απάντηση με βάση τα top αποτελέσματα
  end
  A-->>FE: αποτελέσματα (τίτλος, κατηγορία, περίληψη, ημερομηνία, score) + απάντηση
  FE-->>U: λίστα αποτελεσμάτων
```

RRF: για κάθε αποτέλεσμα, `score = Σ 1 / (k + rank_i)` με `k = 60`, όπου `rank_i` είναι η θέση του στη λίστα keyword και στη λίστα semantic.

## 5. Μοντέλο δεδομένων (πρώτη εκδοχή, οριστικοποιείται από τη Δήμητρα)
- `items`: `id`, `source` (web | telegram), `type` (link | pdf | image | audio | note), `url`, `file_path`, `mime_type`, `title`, `raw_text`, `summary`, `category_id`, `status`, `error_message`, `search_vector tsvector`, `created_at`, `processed_at`.
- `categories`: `id`, `name`.
- `tags` / `item_tags`: πολλά-προς-πολλά.
- `item_chunks`: `id`, `item_id`, `chunk_index`, `content`, `embedding vector(1536)`.
- Indexes: GIN στο `search_vector`, HNSW στο `embedding`, btree στο `created_at`, `status`, `category_id`.

## 6. API (αρχικό συμβόλαιο)
| Μέθοδος | Διαδρομή | Περιγραφή |
|---------|----------|-----------|
| POST | `/api/items` | Δημιουργία item από `url`, `text` ή αρχείο (multipart) |
| GET | `/api/items` | Λίστα με φίλτρα (status, category, type, date_from, date_to) |
| GET | `/api/items/{id}` | Λεπτομέρεια item (κείμενο, περίληψη, tags, status) |
| POST | `/api/items/{id}/retry` | Επανάληψη επεξεργασίας για `failed` item |
| POST | `/api/search` | Αναζήτηση σε φυσική γλώσσα (hybrid) |
| GET | `/api/categories` | Λίστα κατηγοριών |
| GET | `/health` | Health check |

## 7. Δομή repo (στόχος Sprint 0)
```
backend/
  app/api/          # FastAPI routes
  app/workers/      # RQ jobs & ingestion pipeline
  app/providers/    # LLM, embeddings, OCR, transcription, scraper (interfaces + implementations)
  app/search/       # hybrid search, RRF, query parsing
  app/bot/          # Telegram bot
  app/db/           # models, repositories
  migrations/       # Alembic
  tests/            # pytest unit tests
frontend/
  src/              # Next.js app
  tests/            # vitest unit tests
docker-compose.yml
.env.example        # μόνο ονόματα μεταβλητών, ποτέ πραγματικά κλειδιά
.github/workflows/ci.yml
```

## 8. Ρυθμίσεις (environment variables)
`DATABASE_URL`, `REDIS_URL`, `UPLOAD_DIR`, `LLM_PROVIDER` (openai | ollama | fake), `EMBEDDING_PROVIDER`, `OPENAI_API_KEY`, `OLLAMA_BASE_URL`, `WHISPER_MODEL`, `OCR_LANGS`, `TELEGRAM_BOT_TOKEN`. Τα secrets δίνονται μόνο μέσω `.env` (εκτός git) ή GitHub Secrets.
