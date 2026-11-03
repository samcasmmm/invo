# Conventions

## Files & naming
- Files and folders: `kebab-case` (`invoice-form.tsx`, `use-invoices.ts`).
- Components: `PascalCase` named exports. Default exports only where Next requires them (`page.tsx`, `layout.tsx`, …).
- Hooks: `useX` in `features/<domain>/hooks/`.
- Types live next to the code that owns them; shared entity types in `src/lib/db/types.ts`.
- Imports use the `@/` alias (`@/lib/core/money`, `@/components/ui/button`).

## Routes (`src/app`)
- Keep `page.tsx` thin: page header + feature component(s) inside `<Suspense>` with a skeleton fallback.
- `page.tsx` / `layout.tsx` stay Server Components unless they truly need client APIs.
- Dynamic segments (`/billing/[id]`): pass `params` (a Promise) from `page.tsx` to a client child and unwrap with `use(params)` **inside `<Suspense>`** — required under `cacheComponents`.
- Use `<Link>` for navigation so the static shell gets prefetched.

## Components
- Mark `'use client'` at the **lowest** component that needs it, not at the page.
- Prefer composition over boolean props (see the `vercel-composition-patterns` skill).
- Every data view handles 3 states: **loading** (`undefined`) → skeleton, **empty** (`[]`) → empty state with a CTA, **data**.
- Destructive actions (delete, void) use an `AlertDialog` confirm.
- Feedback for mutations via toast (`sonner`).

## Forms
- `react-hook-form` + `zod` schema in `features/<domain>/schema.ts`; same schema validates JSON import.
- Money inputs accept human strings and convert with `parseMoney()`.
- Submit handlers call repository functions; disable the submit button while pending.

## Styling
- Tailwind v4 utility classes; theme tokens are CSS variables in `src/app/globals.css` (managed by shadcn).
- Use `cn()` from `@/lib/utils` to merge classes.
- Don't hand-edit `src/components/ui/*` for one-off styling — wrap or pass `className`. Upstream-style fixes there are OK.
- Support light and dark mode; no hard-coded colors outside the token set.
- Print styles (`print:` variants) for the invoice document view.

## Accessibility
- Every input has a label; icon-only buttons have `aria-label`.
- Keyboard: all actions reachable; dialogs trap focus (shadcn handles this).
- Run the `web-design-guidelines` skill on new screens before calling them done.

## Testing
- Pure logic in `src/lib/{core,billing,payroll}` gets a co-located `*.test.ts`; schema changes get a test in `src/lib/db/migration.test.ts`.
- Critical flows (create client → create invoice → mark paid) verified in a real browser with the `webapp-testing` skill.

## Git
- Default branch `main`; feature work on `feat/<short-name>` branches.
- Conventional commit prefixes: `feat:`, `fix:`, `docs:`, `chore:`, `refactor:`, `test:`.
