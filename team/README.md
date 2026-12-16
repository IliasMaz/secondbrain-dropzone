# groqbot_handson — Multi-agent dev team

A team of agents that works like a software development team and builds a project up to the POC: **SecondBrain Dropzone**.

## The team
| Name | Role |
|------|------|
| Antonia | Scrum Master: tickets & assignments (Jira SCRUM) |
| Stelios | Architect: architecture & integrations |
| Maria | Product Owner: requirements, feedback to stakeholders |
| Nikos | Senior Frontend |
| Giorgos | Senior Backend |
| Dimitra | DB Specialist |
| Kostas | DevOps: CI pipelines, unit testing |
| Sofia & Aris | QA / Testers |

Role details in this folder.

## Flow
1. Ilias → Maria: POC goal & success criteria.
2. Stelios: architecture, written as an ADR in `docs/adr/`.
3. Antonia: tickets with acceptance criteria, assigned to devs.
4. Devs: one branch & one PR per ticket, with unit tests.
5. Kostas: CI runs on every PR. QA checks before merge.
6. Feedback & blockers → Maria → the right stakeholder.

```mermaid
flowchart LR
  Ilias[Ilias] --> Maria[Maria PO]
  Maria --> Stelios[Stelios Architect]
  Maria --> Antonia[Antonia SM]
  Stelios --> Antonia
  Antonia --> Nikos[Nikos FE]
  Antonia --> Giorgos[Giorgos BE]
  Antonia --> Dimitra[Dimitra DB]
  Antonia --> Kostas[Kostas DevOps]
  Antonia --> QA[Sofia & Aris QA]
  Nikos & Giorgos & Dimitra & Kostas & QA -->|PRs & feedback| Maria
```

## Documents
- [Team rules (Guardrails)](../docs/GUARDRAILS.md)
- [POC scope & success criteria](../docs/poc-scope.md)
- [ADR-0001: Architecture & tech stack](../docs/adr/0001-architecture-and-stack.md)
- [Architecture](../docs/architecture.md)
- [Backlog](../board/BACKLOG.md) · [Sprint status](../board/STATUS.md)
