# Agent skills

Skills are installed **per project** with the [`skills`](https://skills.sh) CLI, copied (not symlinked) into `.claude/skills/`, and pinned in `skills-lock.json`. Both are committed so every contributor and agent gets the same set.

## Installed

| Skill | Source | Use it for |
| --- | --- | --- |
| `shadcn` | `shadcn-ui/ui` | Adding, composing, theming, and debugging shadcn/ui components; `components.json` setup |
| `vercel-react-best-practices` | `vercel-labs/agent-skills` | Writing/reviewing React & Next.js code for performance (re-renders, bundle size, waterfalls) |
| `vercel-composition-patterns` | `vercel-labs/agent-skills` | Designing component APIs — compound components, avoiding boolean-prop sprawl, React 19 APIs |
| `web-design-guidelines` | `vercel-labs/agent-skills` | Auditing a screen for UX/accessibility (fetches the latest Vercel Web Interface Guidelines) |
| `webapp-testing` | `anthropics/skills` | Driving the running app with Playwright to verify flows and take screenshots |

## When to reach for which

| Task | Skill(s) |
| --- | --- |
| New screen / form | `shadcn` → `vercel-composition-patterns` → `web-design-guidelines` |
| Performance issue or code review | `vercel-react-best-practices` |
| "Does the flow actually work?" | `webapp-testing` |
| Next.js API question | none — read `node_modules/next/dist/docs/` (version-matched, see `AGENTS.md`) |

## Deliberately not installed
- **Dexie/IndexedDB skills** — the only ones on the registry are low-adoption and unvetted. Data-layer rules live in [architecture/data-model.md](../architecture/data-model.md) instead.
- **Auth / DB / deploy skills** (Clerk, Supabase, Vercel deploy) — out of scope per [product/overview.md](../product/overview.md).

## Managing skills

```bash
# discover
npx skills find <query>
npx skills add <owner/repo> --list

# add (project scope, Claude Code, copied)
npx skills add <owner/repo> --skill <name> -a claude-code --copy -y

# update all project skills / restore from lockfile
npx skills update -p -y
npx skills experimental_install

# remove
npx skills remove <name>
```

Rules:
1. **Review before installing** — skills run with full agent permissions. Read `SKILL.md` and any `scripts/`.
2. Prefer official / high-adoption sources (framework vendors, Anthropic, Vercel).
3. Add every new skill to the table above with a one-line "use it for".
4. Project-specific skills we write ourselves go in `.claude/skills/invo-<name>/`.
