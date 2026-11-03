# 0001. Local-first storage in IndexedDB via Dexie
- Status: Accepted
- Date: 2026-11-03

## Context
Invo should work with no sign-up, no backend, and offline. Data volume is small (hundreds to low thousands of invoices). We need queries by status/client/date and reactive UI updates.

## Decision
- Store all app data in the browser's **IndexedDB**.
- Use **Dexie** as the wrapper (typed tables, indexes, transactions, schema versioning) and **`dexie-react-hooks`' `useLiveQuery`** for reactive reads.
- No Server Actions / Route Handlers for app data. Next.js serves the static shell only.

Rejected: `localStorage` (sync, 5 MB, no indexes); raw IndexedDB API (verbose, error-prone); `idb` (thin — we'd rebuild versioning and live queries).

## Consequences
- Data is per-browser, per-device. Clearing site data deletes everything → **export/import and `navigator.storage.persist()` are required features**.
- All data UI is client-rendered; the server can't prerender user data. Skeletons are mandatory.
- Adding sync later means adding a backend; Dexie Cloud or a custom sync layer would be the upgrade path (new ADR).
