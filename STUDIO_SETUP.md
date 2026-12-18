# Studio setup & maintenance

## 1. What persists, and where
| Layer | Lives in | Persists across cloud sessions? | Who changes it |
|---|---|---|---|
| Skills (vendored + studio) | `.claude/skills/` (committed) | ✅ via git | Claude (`scripts/install-skills.mjs`, `scripts/dev/gen-studio-skills.mjs`) |
| Agents | `.claude/agents/` (committed) | ✅ via git | Claude |
| Project rules | `CLAUDE.md`, `.claude/settings.json` | ✅ via git | Claude |
| Account plugins (Superpowers, Playwright MCP, …) | your claude.ai account | ✅ account-wide | **You** (Add button on the plugin card) |
| Context7 docs MCP | account plugin | ✅ once authorized | **You**: authorize Context7 in claude.ai connector settings |
| Cloud environment (network, variables, setup script) | claude.ai environment settings | ✅ | **You** (or Claude with your approval) |
| `node_modules`, builds, reports | container only | ❌ (recreated on demand) | scripts |

## 2. Cloud environment
Your current environment is **Default**: unrestricted network, no setup script, no variables. That works as-is:
- Skills are committed, so **no setup script is required**.
- Optional setup script (makes the first playtest of a session ~10 s faster):
  ```bash
  cd Thumbwrestling 2>/dev/null && STUDIO_PREINSTALL=1 bash scripts/setup-cloud.sh || true
  ```
- If you later switch to *limited* network access, allow: `github.com`, `registry.npmjs.org` (package managers are allowed by default), `playwright.azureedge.net` (only for CI-style browser installs), and later `*.workers.dev` / your Cloudflare domain for deploy smoke tests.
- Never put API keys in environment variables. If an integration needs a key, Claude asks through the secure credential form.

## 3. Plugins (account level)
See [docs/PLUGIN_INVENTORY.md](docs/PLUGIN_INVENTORY.md). Already active in this account: Superpowers, frontend-design, Playwright (MCP), feature-dev, pr-review-toolkit, commit-commands, claude-code-setup, Security Guidance, code-simplifier, typescript-lsp. **Context7 needs authorization** in your claude.ai connector settings.

## 4. Fresh-session verification (do this once after setup)
Open a **new** Claude Code session on this repo and paste:

> Perform a fresh-session verification of our AI Game Development Studio. Read CLAUDE.md and docs/INSTALLATION_REPORT.md. Run `bash scripts/verify-environment.sh` and confirm that skills, studio agents (list them via your Agent tool), plugins, templates and the playtest workflow are available in this new session. Do not rely on claims from the previous session. Fix what you can at no cost, update docs/INSTALLATION_REPORT.md with what you verified, and tell me whether the studio is ready.

The agent check is the one item this setup session could not verify itself: Claude Code loads agent definitions at session start.

## 5. Maintenance
| Task | Command |
|---|---|
| Update a vendored skill pack | edit its `commit` in `scripts/skills-lock.json`, review the upstream diff, then `node scripts/install-skills.mjs --force` and re-run `node scripts/dev/gen-skill-inventory.mjs` |
| Add a specialist pack (wolffe three.js) to one game | `node scripts/install-skills.mjs --specialist` (adds ~30 skills; remove when done) |
| Restore large example textures for graphics skills | `node scripts/install-skills.mjs --heavy-assets` (git-ignored) |
| Edit a studio skill | edit `scripts/dev/studio-skills.spec.mjs`, run `node scripts/dev/gen-studio-skills.mjs` |
| Change the playtest harness | edit `packages/testing-tools/src/harness.ts`, run `node scripts/sync-shared.mjs` |
| Verify everything | `bash scripts/verify-environment.sh` |

## 6. New game repositories
1. On GitHub: Settings → General → ✅ **Template repository**.
2. "Use this template" → new private repo for the game.
3. In the new repo, delete `games/thumb-war/` and tell Claude your idea (`new-game` skill).
Smaller experiments can live in `games/<slug>/` here (`node scripts/new-game.mjs`).

## 7. Costs
Everything here is $0: open-source skills and libraries, GitHub (Actions: 2,000 free minutes/month for private repos; a CI run is ~6–8 min), Claude Code cloud within your plan's usage. Hosting is free-tier Cloudflare (see [docs/FREE_HOSTING_GUIDE.md](docs/FREE_HOSTING_GUIDE.md)) and only with your approval.
