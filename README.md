# groqbot_handson — Multi-agent dev team

Μια ομάδα από agents που δουλεύει σαν ομάδα προγραμματιστών και χτίζει ένα project μέχρι το POC.

## Η ομάδα
| Όνομα | Ρόλος |
|-------|-------|
| Αντωνία | Scrum Master: tickets & αναθέσεις |
| Στέλιος | Architect: αρχιτεκτονική & integrations |
| Μαρία | Product Owner: απαιτήσεις, feedback προς stakeholders |
| Νίκος | Senior Frontend |
| Γιώργος | Senior Backend |
| Δήμητρα | DB Specialist |
| Κώστας | DevOps: CI pipelines, unit testing |
| Σοφία & Άρης | QA / Testers |

Λεπτομέρειες ρόλων στο `team/`.

## Ροή
1. Ηλίας → Μαρία: στόχος & κριτήρια επιτυχίας του POC.
2. Στέλιος: αρχιτεκτονική, γραμμένη ως ADR στο `docs/adr/`.
3. Αντωνία: tickets με acceptance criteria, ανάθεση σε devs.
4. Devs: ένα branch & ένα PR ανά ticket, με unit tests.
5. Κώστας: CI τρέχει σε κάθε PR. QA ελέγχει πριν το merge.
6. Feedback & blockers → Μαρία → σωστός stakeholder.

```mermaid
flowchart LR
  Ilias[Ηλίας] --> Maria[Μαρία PO]
  Maria --> Stelios[Στέλιος Architect]
  Maria --> Antonia[Αντωνία SM]
  Stelios --> Antonia
  Antonia --> Nikos[Νίκος FE]
  Antonia --> Giorgos[Γιώργος BE]
  Antonia --> Dimitra[Δήμητρα DB]
  Antonia --> Kostas[Κώστας DevOps]
  Antonia --> QA[Σοφία & Άρης QA]
  Nikos & Giorgos & Dimitra & Kostas & QA -->|PRs & feedback| Maria
```

## Έγγραφα
- [Κανόνες ομάδας (Guardrails)](docs/GUARDRAILS.md)
- [Scope & κριτήρια επιτυχίας του POC](docs/poc-scope.md)
- [ADR-0001: Αρχιτεκτονική & tech stack](docs/adr/0001-architecture-and-stack.md)
- [Αρχιτεκτονική](docs/architecture.md)
- [Backlog](board/BACKLOG.md) · [Sprint status](board/STATUS.md)
