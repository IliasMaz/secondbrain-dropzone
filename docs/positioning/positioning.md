# SecondBrain Dropzone — Product positioning

- Author: Natasa (Marketing Lead)
- Ticket: [SCRUM-52](https://liakooras.atlassian.net/browse/SCRUM-52)
- Status: draft for review by Maria (PO)
- Sources: [docs/poc-scope.md](../poc-scope.md) (PR #2) and [ADR-0001](../adr/0001-architecture-and-stack.md)
- Internal only. Not published or sent outside the team without Ilias's approval.

This document describes only what the POC delivers. It adds no features and changes no scope.

## One-liner

SecondBrain Dropzone is a local-only personal inbox where you drop links, PDFs, screenshots and voice notes, and it sorts, summarises and finds them again when you ask in your own words.

## Tagline

**Drop it. Find it again, in your own words.**

## Value proposition

| | |
|---|---|
| **Problem** | We send messages to ourselves or leave dozens of open tabs with articles, recipes, movies and ideas, and never find them again. The content comes in many formats (links, screenshots, voice notes, PDFs), and there is no single place where you can ask for it in your own words. (poc-scope §1) |
| **For whom** | The project stakeholder as the first user, and in general anyone who saves many small things every day and wants to find them again. Used from the desktop (web inbox) and from a phone or anywhere (Telegram capture channel). The POC assumes a single user. (poc-scope §3) |
| **What it does** | Drop a link, PDF, screenshot or voice note into the web inbox, or send it to the Telegram bot. The system reads the text (scraping, PDF text, OCR in Greek and English, transcription in Greek and English), gives each item one category from a fixed list (Technology, Recipes, Movies & TV, Ideas, Work, Personal) plus tags, writes a 2–3 sentence summary in the language of the content, and lets you search in natural language with hybrid search (keyword + semantic, Greek and English). The list can be filtered by category. Everything starts with one `docker compose up`. (poc-scope §4, ADR-0001) |
| **Why it is different** | One inbox for links, PDFs, screenshots and voice notes. Saving from a phone works the same way as messaging yourself: send it to the bot. Everything, including the AI models, runs locally on your own machine; no cloud deployment is part of the POC. |

## Primary persona

Based only on poc-scope §3. Items marked *Assumption* are not stated in the scope and need Maria's confirmation.

- **Who:** a person who saves many small things every day (articles, recipes, movies, ideas) and wants to find them again. In the POC this is the project stakeholder, as a single user. No other demographics are defined.
- **Context:** saves from the desktop in the web inbox, and from a phone or anywhere through the Telegram bot.
- **Behaviour (from the problem statement):** sends messages to themselves or keeps many open tabs, and loses track of what was saved.
- **Need:** one place that takes any format and can be asked in their own words, in Greek or English.
- **POC constraints:** single user, no login.
- *Assumption:* no technical skill level is defined in the scope; none is assumed here.
- *Assumption:* the persona saves content in both Greek and English. The scope supports both languages but does not say who uses them.

## Key messages and proof points

Results are **TBD** until QA records measured values in SCRUM-41 … SCRUM-47. No numbers are claimed here.

| # | Message | Proof point (success criteria, poc-scope §6) | Result |
|---|---|---|---|
| 1 | **Drop a link, PDF, screenshot or voice note, and it gets sorted.** Links, PDFs, screenshots and voice notes become items with text, a category and a summary, automatically. | L2: URL or PDF becomes an item with text, summary and category in under 60 s; ≥ 13/15 ingest without error; category correct ≥ 8/10. L3: ≥ 4/5 screenshots found by a word they contain. L4: 3/3 voice clips found by a spoken phrase. | TBD |
| 2 | **Ask in your own words.** Natural-language hybrid search in Greek and English. | L2: right item in the top 3 for ≥ 8/10 queries (SCRUM-43). | TBD |
| 3 | **Runs on your machine, starts with one command, and captures from your phone.** | L1: `docker compose up` from a clean clone with no manual steps; no secrets in the repo. L5: an item sent to the Telegram bot appears in the inbox end to end, shown in a demo (SCRUM-46; depends on the bot token, pending approval). | TBD |

## Words to use / avoid

| Use | Avoid |
|---|---|
| "local-only", "runs on your machine", "one `docker compose up`" | "cloud", "cloud sync", "available everywhere", "syncs across devices" |
| "personal inbox", "single user" | "team workspace", "sharing", "multi-user", "login" |
| "categorises automatically", "writes a summary" | any accuracy figure ("99% accurate") or result before QA measures it |
| "hybrid search (keyword + semantic)", "find it by asking in your own words" | "AI answers your questions", "chat with your notes" (no LLM answer in search) |
| "search in natural language, Greek and English" | "search by date", "filters in search" (no date filters; time phrases are only query text) |
| "send it to the Telegram bot from your phone" | "browser extension", "native mobile app", "Viber/WhatsApp integration" (out of scope) |
| "POC", "demo" | "production-ready", "scales", "highly available" |
| "notes typed as plain text are not saved in the POC" (if asked) | "save notes", "text input" |

