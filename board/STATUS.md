# Sprint status (owner: Antonia)

## Sprint 0 — Planning & foundations
**Goal:** agreed POC scope, decided architecture, repo skeleton, CI skeleton, docker-compose and DB schema.

**Current state (2026-12-16):**
| Jira | Ticket | Owner | State |
|------|--------|-------|-------|
| SCRUM-13 | POC scope & success criteria (docs/poc-scope.md) | Maria | draft ready — awaiting Ilias's approval |
| SCRUM-14 | ADR-0001 + docs/architecture.md | Stelios | accepted stack (Laravel + React), locked details recorded |
| SCRUM-15 | Repo skeleton | Kostas | todo |
| SCRUM-16 | docker-compose | Kostas | todo |
| SCRUM-17 | CI skeleton (GitHub Actions) | Kostas | todo |
| SCRUM-18 | DB schema & migrations | Dimitra | todo |
| SCRUM-19 | Test strategy | Sofia | todo |

- Backlog created in Jira SCRUM: 8 epics + 25 tickets (SCRUM-5 to SCRUM-37).
- Team rules: docs/GUARDRAILS.md.
- No application code written yet.
- GitHub repo IliasMaz/secondbrain-dropzone exists; `main` holds the initial docs commit (b300dc9). Later doc updates are local only.

**Blocked:** SCRUM-34 (Telegram bot) — waiting for Ilias's approval of the bot token (`TELEGRAM_BOT_TOKEN`).

**Open for Ilias (via Ntelias, approvals only):** scope approval, Telegram bot token approval.

**Deadline:** 16 Dec 2026, 21:00 Athens time, for the full scope. Order: 1 Infra → 2 Core → 3 OCR → 4 Whisper → 5 Capture channel (see board/BACKLOG.md).
