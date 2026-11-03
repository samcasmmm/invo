# Invo

A local-first business document suite. Run several businesses side by side: invoices, quotations, receipts, purchase orders, payslips, and a salary breakup calculator, in three print templates. All data stays in your browser (IndexedDB): no account, no server.

Built with Next.js 16, React 19, Tailwind CSS v4, shadcn/ui, and Dexie.

```bash
bun run test    # unit + migration tests
bun run lint
bun run build   # also checks Cache Components Suspense rules
```

## Quick start

```bash
bun install
bun dev        # http://localhost:3000
```

## Docs

Start at **[docs/README.md](docs/README.md)**:

- [Product overview](docs/product/overview.md) · [Roadmap](docs/product/roadmap.md)
- [Architecture](docs/architecture/overview.md) · [Data model](docs/architecture/data-model.md) · [Conventions](docs/architecture/conventions.md)
- [Dev setup](docs/development/setup.md) · [Agent skills](docs/development/skills.md)
- [Decision records](docs/decisions/README.md)

> ⚠️ Data lives only in this browser. Use **Settings → Export** to back up before clearing site data.
