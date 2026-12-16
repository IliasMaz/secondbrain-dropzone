# Backlog (owner: Αντωνία)

Πηγή αλήθειας: Jira project **SCRUM** — [SCRUM board](https://liakooras.atlassian.net/jira/software/projects/SCRUM/boards).
Κανόνες ομάδας: [docs/GUARDRAILS.md](../docs/GUARDRAILS.md). Τα δείγματα SCRUM-1 έως SCRUM-4 δεν ανήκουν στο project και μένουν ως έχουν.

> **Προθεσμία:** σήμερα, **16/12/2026, 21:00 ώρα Ελλάδας**, για το **πλήρες** scope. Η ομάδα δουλεύει χωρίς διακοπή. Στις 21:00 κάθε επίπεδο βαθμολογείται pass/fail με αποδεικτικά QA· τα επίπεδα 1 και 2 είναι το ελάχιστο για επιτυχία (βλ. [docs/poc-scope.md](../docs/poc-scope.md) §6).

## Σειρά προτεραιότητας
| Προτεραιότητα | Επίπεδο | Tickets |
|---|---|---|
| 1 | Infra: repo, CI, docker-compose Postgres+pgvector | SCRUM-13, SCRUM-14, SCRUM-15, SCRUM-16, SCRUM-17, SCRUM-18, SCRUM-19 |
| 2 | Core: ingestion links + PDF, περίληψη, κατηγοριοποίηση, hybrid search, web UI | SCRUM-20, SCRUM-21, SCRUM-22, SCRUM-23, SCRUM-24, SCRUM-27, SCRUM-28, SCRUM-29, SCRUM-30, SCRUM-31, SCRUM-32, SCRUM-33, SCRUM-35 |
| 3 | OCR screenshots | SCRUM-25 |
| 4 | Whisper φωνητικά | SCRUM-26 |
| 5 | Capture channel (Telegram bot) | SCRUM-34 |

Το SCRUM-36 (e2e) και το SCRUM-37 (CI integration/e2e) γίνονται εφόσον το επιτρέπει ο χρόνος μετά τα επίπεδα 1–2.

## Epics
| Jira | Epic | Owner |
|------|------|-------|
| SCRUM-5 | Infrastructure & CI | Κώστας (DevOps) |
| SCRUM-6 | Data layer | Δήμητρα (DB Specialist) |
| SCRUM-7 | Ingestion workers | Γιώργος (Senior Backend) |
| SCRUM-8 | Search | Γιώργος (Senior Backend) & Δήμητρα (DB Specialist) |
| SCRUM-9 | Frontend | Νίκος (Senior Frontend) |
| SCRUM-10 | Capture channel | Γιώργος (Senior Backend) |
| SCRUM-11 | QA | Σοφία & Άρης (QA) |
| SCRUM-12 | Product & Architecture | Μαρία (Product Owner) & Στέλιος (Architect) |

## Tickets
| Προτερ. | Jira | Ticket | Epic | Owner | Sprint | Status |
|---|---|---|---|---|---|---|
| P1 | [SCRUM-13](https://liakooras.atlassian.net/browse/SCRUM-13) | Ορισμός scope & κριτηρίων επιτυχίας του POC | Product & Architecture | Μαρία | Sprint 0 | review (draft έτοιμο, αναμονή έγκρισης Ηλία) |
| P1 | [SCRUM-14](https://liakooras.atlassian.net/browse/SCRUM-14) | ADR-0001: αρχιτεκτονική & tech stack | Product & Architecture | Στέλιος | Sprint 0 | review (proposed) |
| P1 | [SCRUM-15](https://liakooras.atlassian.net/browse/SCRUM-15) | Repo skeleton (backend FastAPI + frontend Next.js) | Infrastructure & CI | Κώστας | Sprint 0 | todo |
| P1 | [SCRUM-16](https://liakooras.atlassian.net/browse/SCRUM-16) | docker-compose: db (pgvector), redis, api, worker, frontend | Infrastructure & CI | Κώστας | Sprint 0 | todo |
| P1 | [SCRUM-17](https://liakooras.atlassian.net/browse/SCRUM-17) | CI skeleton: GitHub Actions lint + unit tests σε κάθε PR | Infrastructure & CI | Κώστας | Sprint 0 | todo |
| P1 | [SCRUM-18](https://liakooras.atlassian.net/browse/SCRUM-18) | DB schema & migrations (items, categories, tags, chunks/embeddings) | Data layer | Δήμητρα | Sprint 0 | todo |
| P1 | [SCRUM-19](https://liakooras.atlassian.net/browse/SCRUM-19) | Test strategy | QA | Σοφία | Sprint 0 | todo |
| P2 | [SCRUM-20](https://liakooras.atlassian.net/browse/SCRUM-20) | API δημιουργίας items (link, κείμενο, upload αρχείου) | Ingestion workers | Γιώργος | Sprint 1 | todo |
| P2 | [SCRUM-21](https://liakooras.atlassian.net/browse/SCRUM-21) | API λίστας, λεπτομέρειας και retry items | Ingestion workers | Γιώργος | Sprint 1 | todo |
| P2 | [SCRUM-22](https://liakooras.atlassian.net/browse/SCRUM-22) | Worker skeleton & ingestion pipeline (status pending → ready/failed) | Ingestion workers | Γιώργος | Sprint 1 | todo |
| P2 | [SCRUM-23](https://liakooras.atlassian.net/browse/SCRUM-23) | Scraping άρθρων από links | Ingestion workers | Γιώργος | Sprint 1 | todo |
| P2 | [SCRUM-24](https://liakooras.atlassian.net/browse/SCRUM-24) | Εξαγωγή κειμένου από PDF | Ingestion workers | Γιώργος | Sprint 1 | todo |
| P2 | [SCRUM-27](https://liakooras.atlassian.net/browse/SCRUM-27) | Κατηγοριοποίηση, tags & περίληψη με LLM | Ingestion workers | Γιώργος | Sprint 1 | todo |
| P2 | [SCRUM-28](https://liakooras.atlassian.net/browse/SCRUM-28) | Embeddings & indexes (tsvector GIN + pgvector HNSW) | Search | Δήμητρα | Sprint 1 | todo |
| P2 | [SCRUM-29](https://liakooras.atlassian.net/browse/SCRUM-29) | Hybrid search API με RRF και ανάλυση ερωτήματος φυσικής γλώσσας | Search | Γιώργος | Sprint 1 | todo |
| P2 | [SCRUM-30](https://liakooras.atlassian.net/browse/SCRUM-30) | Frontend skeleton & API client | Frontend | Νίκος | Sprint 1 | todo |
| P2 | [SCRUM-31](https://liakooras.atlassian.net/browse/SCRUM-31) | Web inbox: dropzone για αρχεία, links και κείμενο | Frontend | Νίκος | Sprint 1 | todo |
| P2 | [SCRUM-32](https://liakooras.atlassian.net/browse/SCRUM-32) | Λίστα & λεπτομέρεια items με status, κατηγορία, περίληψη | Frontend | Νίκος | Sprint 1 | todo |
| P2 | [SCRUM-33](https://liakooras.atlassian.net/browse/SCRUM-33) | UI αναζήτησης σε φυσική γλώσσα | Frontend | Νίκος | Sprint 1 | todo |
| P2 | [SCRUM-35](https://liakooras.atlassian.net/browse/SCRUM-35) | Integration tests για ingestion & search API | QA | Σοφία | Sprint 1 | todo |
| P2 | [SCRUM-36](https://liakooras.atlassian.net/browse/SCRUM-36) | E2E tests του σεναρίου demo (Playwright) | QA | Άρης | Sprint 1 | todo |
| P2 | [SCRUM-37](https://liakooras.atlassian.net/browse/SCRUM-37) | CI: στάδια integration & e2e tests | Infrastructure & CI | Κώστας | Sprint 1 | todo |
| P3 | [SCRUM-25](https://liakooras.atlassian.net/browse/SCRUM-25) | OCR εικόνων/screenshots (ελληνικά + αγγλικά) | Ingestion workers | Γιώργος | Sprint 1 | todo |
| P4 | [SCRUM-26](https://liakooras.atlassian.net/browse/SCRUM-26) | Transcription φωνητικών σημειώσεων με faster-whisper | Ingestion workers | Γιώργος | Sprint 1 | todo |
| P5 | [SCRUM-34](https://liakooras.atlassian.net/browse/SCRUM-34) | Telegram bot: αποθήκευση link, κειμένου, φωτογραφίας, PDF, φωνητικού | Capture channel | Γιώργος | Sprint 1 | todo |

## Πλάνο CI (Κώστας, DevOps)
Ο κώδικας φιλοξενείται στο **GitHub**, οπότε το CI είναι **GitHub Actions** (`.github/workflows/ci.yml`).

**Sprint 0 — SCRUM-17 (CI skeleton):**
- Trigger: κάθε pull request (PR) και push στο `main`.
- Job `backend`: Python 3.12, `ruff check` + `ruff format --check`, `pytest` (unit tests με fake providers, χωρίς δίκτυο/κλειδιά).
- Job `frontend`: Node 20, `eslint`, `tsc --noEmit`, `vitest run`.
- Κανένα secret δεν χρειάζεται για lint/unit tests.

**Sprint 1 — SCRUM-37 (integration & e2e):**
- Service containers `pgvector/pgvector:pg16` και `redis`.
- Job integration tests (Σοφία, SCRUM-35).
- Job e2e με Playwright πάνω σε `docker compose up` (Άρης, SCRUM-36).
- Προαιρετικά coverage report.

**Κανόνες merge:** κανένα merge χωρίς πράσινο CI και review (QA, και Στέλιος/Δήμητρα όπου αλλάζουν συμβόλαια ή schema). Προτείνεται branch protection στο `main` — μόνο με έγκριση του Ηλία, αφού στηθεί το remote repo.
