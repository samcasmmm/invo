# Invo documentation

Invo is a **local-first invoicing app**. All data lives in the browser (IndexedDB); there is no backend and no auth.

## Map

| Area | Doc | Read it when… |
| --- | --- | --- |
| Product | [product/overview.md](product/overview.md) | You need to know what Invo is, who it's for, and what's out of scope |
| Product | [product/roadmap.md](product/roadmap.md) | Picking the next feature / checking status |
| Architecture | [architecture/overview.md](architecture/overview.md) | Before writing any route, component, or data code |
| Architecture | [architecture/data-model.md](architecture/data-model.md) | Touching IndexedDB, entities, money, dates, or invoice math |
| Architecture | [architecture/conventions.md](architecture/conventions.md) | Naming, folders, component and styling rules |
| Development | [development/setup.md](development/setup.md) | Running, building, linting, adding shadcn components |
| Development | [development/skills.md](development/skills.md) | Which agent skill to use, and how skills are installed/updated |
| Decisions | [decisions/](decisions/README.md) | Why something is the way it is (ADRs) |

## Keeping docs current

- A change that alters a rule in these docs updates the doc **in the same commit**.
- A new architectural choice gets an ADR in [decisions/](decisions/README.md).
- Roadmap status is updated when a feature starts and when it ships.
