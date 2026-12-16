---
marp: true
title: SecondBrain Dropzone POC — PMO project status
paginate: true
---

# SecondBrain Dropzone POC
## PMO project status

- Prepared by: Antonia (Scrum Master), for Ilias (stakeholder)
- Ticket: [SCRUM-51](https://liakooras.atlassian.net/browse/SCRUM-51)
- **Data snapshot: 2026-12-16 20:37 Athens time** (Jira project SCRUM, GitHub `IliasMaz/secondbrain-dropzone`)
- Every number in this deck comes from that live snapshot. Status changes after 20:37 are not reflected.

---

## 1. POC goal and scope

**Goal:** one personal inbox where the user drops links, PDFs, screenshots and voice notes. The system categorises each item automatically, writes a short summary, and lets the user find it with natural-language search.
(Source: `docs/poc-scope.md` §1–2, on PR #2.)

**In scope**
- Web inbox (dropzone): drag & drop a file, paste a link
- Ingestion: link scraping (readability), PDF text (`pdftotext`), screenshot OCR (`tesseract`, Greek + English), voice transcription (faster-whisper)
- Automatic categorisation from a locked list: Technology, Recipes, Movies & TV, Ideas, Work, Personal; free tags; 2–3 sentence summary
- Hybrid search: Postgres full-text + pgvector embeddings, combined with RRF; no filters, no LLM answer
- Processing status per item (pending / processing / ready / failed)
- One capture channel: Telegram bot (long polling)
- Local execution only, with `docker compose up`

**Stack (ADR-0001):** Laravel (API + queue workers on the database queue in Postgres), React + Vite, `pgvector/pgvector:pg17`, local Ollama (`bge-m3` embeddings, small chat model).

---

## 1b. Out of scope for the POC

From `docs/poc-scope.md` §4 "Out of scope for the POC":

- Browser extension (post-POC)
- Login / multiple users / permissions; native mobile apps
- Viber/WhatsApp integrations; video processing; email attachments
- Cloud deployment, scaling, high availability
- User-managed folders, sharing
- A text / note input field (PO decision)
- An LLM-generated answer in search results (PO decision)
- Filters inside search (PO decision); category filtering is offered on the inbox list via `GET /api/items?category=`
- LLM query parsing

See also the separate **Post-POC ideas** section at the end of this deck.

---

## 2. Team and roles

| Name | Role |
|---|---|
| Ilias | Stakeholder |
| Ntelias | Coordinator |
| Maria | Product Owner |
| Stelios | Architect |
| Lefteris | Dev Lead (review and merge queue) |
| Antonia | Scrum Master (Jira backlog, board) |
| Nikos | Senior Frontend |
| Giorgos | Senior Backend |
| Dimitra | DB Specialist |
| Kostas | DevOps |
| Sofia & Aris | QA |
| Natasa | Marketing Lead (demo presentation, positioning) |

Jira has no assignees set; ownership is tracked with the label `owner-<name>`.
Sources: `team/README.md` (PR #2 branch), Jira labels, SCRUM-50/SCRUM-52.

---

## 3. Timeline and deadline

| Time (Athens) | Event | Source |
|---|---|---|
| 19:10 | Jira project placeholders SCRUM-1..4 created | Jira created time |
| 19:27–19:29 | Epics SCRUM-5..12 and implementation tickets SCRUM-13..37 created | Jira created time |
| 19:51 | First PR opened (#1, later closed as superseded by #2) | GitHub |
| 19:51–19:54 | QA dataset, QA check and infra follow-up tickets SCRUM-38..49 created | Jira created time |
| 20:26 | SCRUM-50 POC demo presentation created (Natasa) | Jira |
| 20:32 | SCRUM-51 PMO status presentation created (Antonia) | Jira |
| 20:33 | SCRUM-52 positioning doc created (Natasa) | Jira |
| **21:00** | **Deadline: full scope (all 5 levels), pass/fail per level with QA evidence** | `docs/poc-scope.md` |

At the 20:37 snapshot, about **23 minutes** remained until 21:00.

---

## 4. Jira progress by status

Jira project SCRUM has **52 issues** (SCRUM-1..52). **Done: 0.**

| Group | To Do | In Progress | In Review | Done | Total |
|---|---|---|---|---|---|
| **Work tickets SCRUM-13..52** | 21 | 2 | 17 | 0 | **40** |
| Epics SCRUM-5..12 (containers, not work) | 8 | 0 | 0 | 0 | 8 |
| Placeholders SCRUM-1..4 (Jira defaults, not project work) | 2 | 2 | 0 | 0 | 4 |
| All issues | 31 | 4 | 17 | 0 | 52 |

Notes:
- The 2 work tickets In Progress are SCRUM-32 (Nikos) and SCRUM-52 (Natasa).
- SCRUM-52 is **In Progress** although its PR #22 is open (board not yet synced at 20:37).
- SCRUM-49 is To Do and superseded (docs moved into SCRUM-16/SCRUM-17); it is kept, not deleted.
- SCRUM-34 carries the `blocked` label.

---

## 4b. Jira progress by owner label (work tickets SCRUM-13..52)

| Owner label | Team member | To Do | In Progress | In Review | Done | Total |
|---|---|---|---|---|---|---|
| owner-giorgos | Giorgos (BE) | 7 | 0 | 3 | 0 | 10 |
| owner-aris | Aris (QA) | 5 | 0 | 2 | 0 | 7 |
| owner-kostas | Kostas (DevOps) | 3 | 0 | 3 | 0 | 6 |
| owner-sofia | Sofia (QA) | 4 | 0 | 2 | 0 | 6 |
| owner-nikos | Nikos (FE) | 0 | 1 | 3 | 0 | 4 |
| owner-dimitra | Dimitra (DB) | 0 | 0 | 2 | 0 | 2 |
| owner-natasa | Natasa (Marketing) | 0 | 1 | 1 | 0 | 2 |
| owner-maria | Maria (PO) | 1 | 0 | 0 | 0 | 1 |
| owner-stelios | Stelios (Architect) | 0 | 0 | 1 | 0 | 1 |
| owner-antonia | Antonia (SM) | 1 | 0 | 0 | 0 | 1 |
| **Total** | | **21** | **2** | **17** | **0** | **40** |

Epics are excluded (they are all To Do: owner-giorgos 3, owner-kostas 1, owner-dimitra 1, owner-nikos 1, owner-sofia 1, owner-maria 1).

---

## 5. Pull requests and CI

**22 PRs opened in total: 18 open, 0 merged, 1 closed without merge (#1, superseded by #2). `main` has only the initial commit.**

| CI state on the PR head (20:37) | PRs | Count |
|---|---|---|
| All checks green (`backend`, `frontend`, `pr-rules`) | #4, #7, #8, #10, #11, #13, #14, #17, #21 | 9 |
| CI in progress | #6 | 1 |
| No CI run (based on `main`, which has no CI workflow until #4 merges) | #2, #3, #12, #15, #16, #19, #20, #22 | 8 |

- No formal GitHub approving reviews (by team decision: no required approvals; reviews are PR comments plus QA OK). Sign-offs recorded as PR comments: QA OK on #3, #4, #12, #16; DB review OK on #14.
- Planned merge order: #3, #4, then rebase the others onto `main` (#7 before #8; #14 is stacked on #8; #16 after #15).

---

## 5b. Open pull requests

| PR | Ticket | Base | CI on head |
|---|---|---|---|
| #2 | SCRUM-14 Sprint 0 docs + ADR-0001 | main | no CI run |
| #3 | SCRUM-15 Repo skeleton | main | no CI run |
| #4 | SCRUM-17 CI skeleton | SCRUM-15-repo-skeleton | green |
| #6 | SCRUM-16 docker compose | SCRUM-17-ci-skeleton | in progress |
| #7 | SCRUM-18 DB schema | SCRUM-17-ci-skeleton | green |
| #8 | SCRUM-28 Search indexes + hybrid_search() | SCRUM-18-db-schema | green |
| #10 | SCRUM-30 Frontend skeleton | SCRUM-17-ci-skeleton | green |
| #11 | SCRUM-22 Ingestion pipeline | SCRUM-18-db-schema | green |
| #12 | SCRUM-39 QA dataset screenshots + voice | main | no CI run |
| #13 | SCRUM-20 Create items API | SCRUM-22-ingestion-pipeline | green |
| #14 | SCRUM-29 Search API | SCRUM-28-search-indexes | green |
| #15 | SCRUM-38 QA dataset links + PDFs | main | no CI run |
| #16 | SCRUM-40 QA search queries | main | no CI run |
| #17 | SCRUM-31 Inbox dropzone | SCRUM-30-frontend-skeleton | green |
| #19 | SCRUM-19 Test strategy | main | no CI run |
| #20 | SCRUM-50 POC demo presentation | main | no CI run |
| #21 | SCRUM-33 Search UI | SCRUM-30-frontend-skeleton | green |
| #22 | SCRUM-52 Positioning doc | main | no CI run |

---

## 6. Success criteria L1–L5

Status comes **only** from QA results and evidence on SCRUM-41..47. At 20:37 none of these tickets has a PASS/FAIL result.

| Level | Criterion (poc-scope §6) | QA ticket | Jira status | Status |
|---|---|---|---|---|
| L1 Infra | Clean clone + `docker compose up`; CI green on main; no secrets | SCRUM-41 (Q1) | To Do | **not yet measured** |
| L2 Core | URL/PDF to item < 60 s; ≥ 13/15 ingest; category correct ≥ 8/10; UI list/detail/search | SCRUM-42 (Q2) | To Do | **not yet measured** |
| L2 Core | Right item in top 3 for ≥ 8/10 queries | SCRUM-43 (Q3) | To Do | **not yet measured** |
| L3 OCR | ≥ 4/5 screenshots findable | SCRUM-44 (Q4) | To Do | **not yet measured** |
| L4 Voice | 3/3 clips findable | SCRUM-45 (Q5) | To Do | **not yet measured** |
| L5 Telegram | Telegram message appears in the inbox end to end | SCRUM-46 (Q6) | To Do | **not yet measured** |
| Report | Pass/fail per level with evidence, by 21:00 | SCRUM-47 (Q7) | To Do | **not yet measured** |

L1 + L2 is the minimum for the POC to count as successful. Green CI on open PRs is not QA evidence for L1.

---

## 7. Risks and blockers

| # | Risk / blocker | Evidence at 20:37 |
|---|---|---|
| 1 | **Nothing merged yet** with ~23 minutes to the deadline; 18 PRs open, many stacked on each other | GitHub PR list; `main` has only the initial commit |
| 2 | **No QA measurement yet** for any level; QA checks SCRUM-41..47 are all To Do | Jira |
| 3 | **SCRUM-34 Telegram bot is blocked** (`blocked` label): waiting for Ilias's approval of the bot token. L5 depends on it | SCRUM-34 description; poc-scope §8 |
| 4 | **Core work not started in Jira:** SCRUM-21, 23, 24, 25, 26, 27 are To Do | Jira |
| 5 | **CI not running on PRs based on `main`** until #4 merges | GitHub checks |
| 6 | **Branch protection (SCRUM-48)** not applied; it waits for the skeleton merge and Ilias's approval. Its title still says "review required", but the recorded decision is no required approvals | SCRUM-48 description and comment |
| 7 | Board sync lag: SCRUM-52 In Progress while PR #22 is open | Jira + GitHub |
| 8 | Docker build cache issue on the development machine: reported by the coordinator; not recorded in Jira or GitHub | Could not verify from Jira/GitHub |

---

## 8. Pending approvals from Ilias

| Item | Status at 20:37 | Source |
|---|---|---|
| Telegram bot token (env-only, never in code or tickets) | Pending; blocks SCRUM-34 and L5 | SCRUM-34; poc-scope §8 "Open questions for Ilias" |
| Branch protection on `main` (SCRUM-48) | Needs Ilias's approval; apply after the skeleton merges | SCRUM-48 notes |
| Public vs private repository | The repository is **public** on GitHub now. A pending decision is reported by the coordinator but is not recorded in Jira or the scope docs | GitHub repository settings |
| Docker build cache prune on the development machine | Reported as pending by the coordinator; not recorded in Jira or GitHub | Could not verify |
| Publishing or sending presentations outside the team | Requires Ilias's approval (SCRUM-50, SCRUM-51 conditions) | SCRUM-50 / SCRUM-51 |

Also noted: `docs/poc-scope.md` (PR #2) is marked "draft, pending Ilias's approval", and SCRUM-13 is To Do.

---

## 9. Next steps

1. Merge #3 and #4 after review and green CI, then rebase the stacked PRs onto `main` in the agreed order.
2. Finish and merge the core tickets still in To Do or In Progress (SCRUM-21, 23, 24, 27, 32, 33) as far as time allows.
3. Get Ilias's decision on the Telegram token so SCRUM-34 can start (L5).
4. QA runs Q1–Q7 (SCRUM-41..47) on merged `main` and records PASS/FAIL with evidence.
5. QA publishes the Q7 pass/fail report per level by 21:00; the demo deck (SCRUM-50) shows only levels with QA evidence.
6. Apply branch protection (SCRUM-48) after Ilias's approval.

---

## Post-POC ideas

These requests were rejected or deferred. They are **ideas for after the POC, not remaining work**, and have no implementation ticket.

| Idea | Decision |
|---|---|
| Text / note input | Not in the POC (PO decision); input is link and file only |
| LLM short answer in search results | Not in the POC (PO decision) |
| Browser extension | Deferred to post-POC; Telegram bot chosen as the capture channel |
| Cloud deployment | Out of scope; the POC runs locally only |
| Redis | Not used; the queue runs on the database driver in Postgres (ADR-0001) |

Sources: `docs/poc-scope.md` §4 and ADR-0001.
