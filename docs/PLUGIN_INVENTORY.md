# Plugin inventory

Plugins are **account-level** (claude.ai) and can only be added by you via the Add button. Editing files in
this repo does not install them. Status below was observed **in the setup session on 2026-12-18**: the plugin's
skills, agents or MCP tools appeared in the session. (`ListPlugins` returned an empty list from inside the cloud
container, so the evidence is the loaded components, not that API.)

| Plugin | Source (Anthropic Directory) | Tier | Status | Evidence | Cost | Fallback if unavailable |
|---|---|---|---|---|---|---|
| Superpowers | obra/superpowers v7.1.0 | Core | ✅ active | `superpowers:*` skills loaded (15) | $0 | `node scripts/install-skills.mjs --fallback` vendors the same skills (pinned) |
| frontend-design | anthropics/claude-plugins-official | Core | ✅ active | `frontend-design:frontend-design` | $0 | `--fallback` vendors anthropics/skills frontend-design |
| Playwright (MCP) | Microsoft | Core | ✅ active | `mcp__plugin_playwright_playwright__*` tools | $0 | Studio Playwright harness (`packages/testing-tools`), always used for automated tests |
| Context7 | Upstash | Core | ⚠️ installed, **needs authorization** | MCP server listed as requiring auth | free tier | WebSearch/WebFetch of official docs; vendored skills carry version notes |
| feature-dev | Anthropic | Core | ✅ active | `feature-dev:feature-dev` command | $0 | `superpowers:writing-plans` + `game-architecture` |
| pr-review-toolkit | Anthropic | Core | ✅ active | `pr-review-toolkit:review-pr` | $0 | built-in `/code-review` |
| Security Guidance | Anthropic | Core | ✅ active | its PostToolUse hook fired on an edit in this session | $0 | built-in `/security-review`, `game-security-review` skill |
| typescript-lsp | Anthropic | Core | ⚠️ enabled, unverified | no visible component; needs a fresh session to confirm | $0 | `tsc --noEmit` in every template |
| claude-code-setup | Anthropic | Secondary | ✅ active | `claude-code-setup:claude-automation-recommender` | $0 | — |
| code-simplifier | Anthropic | Secondary | ✅ enabled (agent) | agent component; verify in fresh session | $0 | built-in `/simplify` |
| commit-commands | Anthropic | Secondary | ✅ active | `commit-commands:*` | $0 | plain git |
| code-review | Anthropic | Secondary | ⏸ not added (deliberate) | overlaps built-in `/code-review` + pr-review-toolkit | $0 | built-in `/code-review` |
| Cloudflare | cloudflare/skills | Conditional | ⏸ add at Thumb War P3 (online) | — | free tier | `free-hosting` + `multiplayer-design` skills |
| GitHub (MCP) | GitHub | Conditional | ⏸ not needed | `gh` CLI already works in cloud sessions | $0 | `gh api` |
| Supabase | supabase-community | Conditional | ⏸ not planned | Thumb War uses Durable Objects SQLite | free tier | — |
| Vercel / Netlify | partners | Conditional | ⏸ not planned | single-provider decision (bible C10) | — | — |
| Figma, Sentry | partners | Conditional | ⏸ not planned | add only if you start using them | — | — |

**Avoid duplicates:** don't run `install-skills.mjs --fallback` while the Superpowers / frontend-design plugins are active, or the same skills appear twice.
