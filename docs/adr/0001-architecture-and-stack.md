# ADR-0001: Αρχιτεκτονική & tech stack του SecondBrain Dropzone

- Status: proposed (προς έγκριση από τον Ηλία)
- Date: 2026-12-16
- Decider: Στέλιος (Architect)

## Context
Το POC (βλ. [docs/poc-scope.md](../poc-scope.md)) είναι ένα προσωπικό inbox όπου ο χρήστης ρίχνει links, PDF, εικόνες/screenshots και φωνητικές σημειώσεις. Το σύστημα τα επεξεργάζεται στο background (scraping, εξαγωγή κειμένου, OCR, transcription), τα κατηγοριοποιεί και γράφει περίληψη, και επιτρέπει αναζήτηση σε φυσική γλώσσα με hybrid search (keyword + vector embeddings με pgvector). Χρειάζεται και ένα κανάλι καταγραφής: επιλέχθηκε το Telegram bot.

Απαιτήσεις για το stack:
- Να σηκώνεται τοπικά με `docker compose up`.
- Καλό οικοσύστημα για AI/OCR/ήχο.
- Ένα ενιαίο σημείο για δεδομένα, full-text search και vectors (pgvector).
- Απλό CI σε GitHub Actions (lint + unit tests σε κάθε pull request).

## Decision
- **Monorepo** με `backend/` (Python) και `frontend/` (TypeScript).
- **Backend API:** Python 3.12 + FastAPI. Ίδιος κώδικας για API, workers και Telegram bot.
- **Workers:** ξεχωριστό process με **RQ** (Redis Queue). Η ουρά είναι **Redis**. Ο worker τρέχει pipeline: extract → enrich (LLM) → embed → index.
- **Βάση:** PostgreSQL 16 με **pgvector**. Full-text search με `tsvector`/GIN (configuration `simple` + `unaccent`, ώστε να δουλεύει και για ελληνικά) και vectors με HNSW index (cosine). Συνδυασμός αποτελεσμάτων με **Reciprocal Rank Fusion (RRF)**.
- **Αποθήκευση αρχείων:** τοπικό volume (`/data/uploads`) που μοιράζονται API και worker. Όχι object storage στο POC.
- **Εξαγωγή περιεχομένου:**
  - Links/άρθρα: `trafilatura` (fallback `httpx` + `readability-lxml`).
  - PDF: `pypdf` για κείμενο· αν το κείμενο είναι σχεδόν κενό (σκαναρισμένο), μετατροπή σελίδων σε εικόνες και OCR.
  - Εικόνες: **Tesseract OCR** (`ell` + `eng`) μέσω `pytesseract`.
  - Ήχος: **faster-whisper** (μοντέλο `small`, τοπικά, CPU) — χωρίς κόστος και χωρίς εξάρτηση από εξωτερικό API.
- **LLM & embeddings:** πίσω από interfaces (`LLMProvider`, `EmbeddingProvider`) με δύο υλοποιήσεις:
  - Προεπιλογή: **OpenAI** (`gpt-4o-mini` για κατηγοριοποίηση/περίληψη/ανάλυση ερωτήματος, `text-embedding-3-small` με 1536 διαστάσεις).
  - Τοπική εναλλακτική: **Ollama** (π.χ. `llama3.1` + `nomic-embed-text`), ως προαιρετικό profile στο docker-compose.
  - Για tests: fake providers, ώστε τα unit tests να μη χρειάζονται δίκτυο ή κλειδιά.
- **Ανάλυση ερωτήματος φυσικής γλώσσας:** το LLM εξάγει δομημένα φίλτρα (θέμα, τύπος περιεχομένου, χρονικό διάστημα όπως «Νοέμβριος» → `date_from`/`date_to`) και όρους αναζήτησης· μετά τρέχει hybrid search με αυτά τα φίλτρα.
- **Frontend:** Next.js (React, TypeScript), dropzone, λίστα/λεπτομέρεια items, μπάρα αναζήτησης.
- **Κανάλι καταγραφής:** Telegram bot με `python-telegram-bot`, long polling (δεν χρειάζεται δημόσιο URL), καλεί το ίδιο API με το frontend.
- **Τοπική εκτέλεση:** `docker-compose.yml` με services: `db` (pgvector/pgvector:pg16), `redis`, `api`, `worker`, `telegram-bot`, `frontend`, προαιρετικά `ollama`.
- **Migrations:** Alembic (ιδιοκτησία Δήμητρας).
- **CI:** GitHub Actions — lint (ruff, eslint) + unit tests (pytest, vitest) σε κάθε pull request· αργότερα integration tests με service containers (Postgres+pgvector, Redis) και e2e (Playwright).

Λεπτομέρειες και διαγράμματα: [docs/architecture.md](../architecture.md).

## Alternatives considered
| Θέμα | Εναλλακτική | Γιατί όχι για το POC |
|------|-------------|----------------------|
| Backend | Node.js/TypeScript (NestJS) | Ενοποιημένη γλώσσα με το frontend, αλλά το οικοσύστημα για Whisper/OCR/scraping είναι πιο ώριμο στην Python |
| Ουρά | Celery | Πιο βαρύ σε ρύθμιση· το RQ αρκεί για απλά background jobs |
| Ουρά | Postgres ως ουρά (π.χ. `SKIP LOCKED`) | Λιγότερα services, αλλά περισσότερο custom κώδικα· το Redis είναι φθηνό τοπικά |
| Vectors | Ξεχωριστή vector DB (Qdrant, Chroma) | Δεύτερο σύστημα δεδομένων· το pgvector κρατά metadata, full-text και vectors σε ένα μέρος και επιτρέπει φίλτρα σε SQL |
| Transcription | OpenAI Whisper API | Κόστος και εξάρτηση από δίκτυο· το faster-whisper τρέχει τοπικά |
| OCR | Cloud OCR (Google Vision κ.λπ.) | Κόστος, κλειδιά· το Tesseract υποστηρίζει ελληνικά τοπικά |
| Frontend | Απλό React + Vite | Εξίσου καλό· το Next.js επιλέγεται για δομή και ευκολία, χωρίς να είναι κρίσιμο |
| Κανάλι | Browser extension | Εκτός POC κατά το scope (βλ. poc-scope.md)· μπορεί να προστεθεί αργότερα πάνω στο ίδιο API |
| Αποθήκευση | MinIO/S3 | Υπερβολικό για single-user τοπικό POC |

## Consequences
- Θετικά: ένα `docker compose up` σηκώνει τα πάντα· ένα σημείο δεδομένων (Postgres) για metadata, full-text και vectors· εναλλάξιμοι πάροχοι AI· tests χωρίς εξωτερικές υπηρεσίες.
- Αρνητικά/ρίσκα:
  - Το faster-whisper και το Tesseract μεγαλώνουν το image του worker και θέλουν CPU· αποδεκτό για POC.
  - Η ελληνική αναζήτηση με `simple` δεν κάνει stemming· η σημασιολογική αναζήτηση με embeddings αντισταθμίζει εν μέρει.
  - Η διάσταση των embeddings εξαρτάται από τον πάροχο· αλλαγή παρόχου embeddings απαιτεί επανυπολογισμό όλων των vectors (migration).
  - Αν δεν υπάρχει API key OpenAI, χρειάζεται το τοπικό profile Ollama (πιο αργό σε CPU).
- Ανοιχτό: επιβεβαίωση από τον Ηλία για διαθέσιμο API key (βλ. poc-scope.md §8).
