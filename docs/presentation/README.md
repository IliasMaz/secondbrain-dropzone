# POC demo presentation

Ticket: [SCRUM-50](https://liakooras.atlassian.net/browse/SCRUM-50)

- [`poc-presentation.md`](poc-presentation.md) — the deck: problem, solution, target persona, architecture, demo flow, success criteria L1–L5, results, and a "Next" slide with post-POC ideas.

## Viewing

- **On GitHub:** open `poc-presentation.md`. Slides are separated by `---`; GitHub shows the Markdown and renders the mermaid architecture diagram.
- **As slides:** the file is [Marp](https://marp.app/)-compatible. Open it in VS Code with the *Marp for VS Code* extension, or run:

```bash
npx @marp-team/marp-cli docs/presentation/poc-presentation.md
```

  Add `--pdf`, `--pptx` or `--html` to export. Exporting needs network access to download the CLI unless it is already installed.

## Rules for this deck

- Internal only. Not published or sent outside the team without Ilias's approval.
- Results stay `TBD — to be filled when measured` until QA records measured values in SCRUM-41 … SCRUM-47. No invented numbers.
- The demo flow follows poc-scope.md §7 and the "Demo script" table in docs/test-strategy.md §3.
- No secrets, tokens or personal data, including in screenshots.
