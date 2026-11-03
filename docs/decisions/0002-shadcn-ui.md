# 0002. shadcn/ui for components
- Status: Accepted
- Date: 2026-11-03

## Context
We need accessible, good-looking forms, tables, dialogs, and menus on Tailwind v4 without building a design system from scratch.

## Decision
Use **shadcn/ui**: components are generated into `src/components/ui/` via the shadcn CLI and owned by this repo. Theme tokens live as CSS variables in `src/app/globals.css`. Toasts via `sonner`; forms via `react-hook-form` + `zod`.

## Consequences
- We own the component code — upgrades are manual (`shadcn add --overwrite` / diff).
- Avoid one-off edits inside `components/ui`; compose in `components/` or `features/` instead.
- The `shadcn` agent skill is installed to keep usage consistent.
