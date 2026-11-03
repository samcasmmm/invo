# Agent skills

Skills are installed **per project** with the [`skills`](https://skills.sh) CLI and copied (not symlinked) into `.claude/skills/`. Only `skills-lock.json` is committed: `.claude/` is git-ignored, so after cloning run `npx skills experimental_install` to restore the exact pinned set.

## Installed

| Skill | Source | Use it for |
| --- | --- | --- |
| `shadcn` | `shadcn-ui/ui` | Adding, composing, theming, and debugging shadcn/ui components |
| `vercel-react-best-practices` | `vercel-labs/agent-skills` | React/Next.js performance: re-renders, bundle size, waterfalls |
| `vercel-composition-patterns` | `vercel-labs/agent-skills` | Component API design, compound components, React 19 APIs |
| `web-design-guidelines` | `vercel-labs/agent-skills` | UX/accessibility audit against Vercel's Web Interface Guidelines (fetches them) |
| `webapp-testing` | `anthropics/skills` | Driving the running app with Playwright: verify flows, screenshots |
| `fullstack-guardian` | `jeffallan/claude-skills` | Feature design across UI, data, and security, with a security checkpoint before coding |
| `security-and-hardening` | `addyosmani/agent-skills` | Threat-modelling and hardening input handling, storage, headers, dependencies |
| `impeccable` | `pbakaus/impeccable` | Design critique, audit, polish, and harden commands; "craft floor" quality checks |
| `frontend-design` | `anthropics/skills` | Choosing a visual direction that doesn't look like a template |
| `ui-ux-pro-max` | `nextlevelbuilder/ui-ux-pro-max-skill` | UX rules (accessibility, touch, forms, navigation) and a local catalog of palettes and font pairings |
| `top-design` | `wondelai/skills` | Craft scoring for typography, composition, and motion (the "award-level" bar) |

## When to reach for which

| Task | Skill(s) |
| --- | --- |
| New feature end to end | `fullstack-guardian` → `security-and-hardening` |
| New screen / form | `shadcn` → `vercel-composition-patterns` → `ui-ux-pro-max` (UX rules) |
| Visual direction or restyle | `frontend-design` + `impeccable` (keep to the approved world in [DESIGN.md](../../DESIGN.md)) |
| "Make it polished" / pre-release pass | `impeccable` (`polish`, `audit`) → `web-design-guidelines` |
| Performance / code review | `vercel-react-best-practices` |
| "Does the flow actually work?" | `webapp-testing` |
| Next.js API question | none; read `node_modules/next/dist/docs/` (version-matched, see `AGENTS.md`) |

`top-design` and similar "Awwwards" skills target marketing sites. Invo is an *Operate* surface, where precision and restraint beat motion, so use them for craft checks, not scroll effects.

## Known limitations
- `impeccable`'s setup launcher downloads a prebuilt binary on first run. Use its documented fallback instead: read `DESIGN.md` directly.
- `ui-ux-pro-max` ships a Python search script. If running it isn't allowed, read its CSVs under `.claude/skills/ui-ux-pro-max/data/`.

## Deliberately not installed
- **Dexie/IndexedDB skills**: the only ones on the registry have low adoption and haven't been vetted. Data-layer rules live in [architecture/data-model.md](../architecture/data-model.md).
- **Auth / cloud DB / deploy skills**: out of scope per [product/overview.md](../product/overview.md).
- **`build-awwwards-quality-sites`**: requires GSAP, Three.js, and smooth scrolling, which is wrong for an app UI.

## Managing skills

```bash
npx skills find <query>                       # discover
npx skills add <owner/repo> --list            # see what a repo offers
npx skills add <owner/repo> --skill <name> -a claude-code --copy -y   # add (project scope)
npx skills update -p -y                       # update project skills
npx skills experimental_install               # restore from skills-lock.json
npx skills remove <name>
```

Rules:
1. **Review before installing.** Skills run with full agent permissions, so read `SKILL.md` and any `scripts/`. Install into a scratch folder first if unsure.
2. Prefer official or high-adoption sources.
3. Add every new skill to the table above with a one-line "use it for".
4. Project-specific skills we write go in `.claude/skills/invo-<name>/`.
