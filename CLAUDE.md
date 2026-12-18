# AI Game Development Studio — project instructions

This repository is a reusable game studio (skills, agents, templates, testing lab), and it hosts the
game **Thumb War** (`games/thumb-war/`). The user is the **Creative Director (CD)**; Claude is the lead developer.

## Always
1. **Route first.** At the start of any game task, use the `studio-router` skill. It picks the skills, agents and lifecycle stage. Don't make the CD name skills.
2. **The game bible outranks defaults.** For Thumb War, read `games/thumb-war/docs/00-GAME-BIBLE.md` (Status, §17 Open Decisions, §18 Build Order) before working. Change it with small edits plus a Decision Log row, never by regenerating it.
3. **Evidence before claims.** Nothing "works" until typecheck, tests, build and a real playtest (`node scripts/run-playtest.mjs <game-dir>`) pass and you've looked at the gameplay screenshots. Compiling is not working.
4. **Ask the CD only consequential creative questions**, in small groups, with options + a recommendation + the effect on effort and quality. Never re-ask answered questions (check the game's DECISIONS.md).
5. **$0 budget.** No paid APIs, plugins, assets or hosting, and no billing, without explicit CD approval. Don't assume LLM subscriptions include API credits.
6. **Approval required** before: public deployment, creating or authorizing external accounts, new paid services, locking an OPEN decision.
7. **Original work only.** Inspiration from other games is fine; copying names, characters, art, UI or music is not.
8. **Security:** never commit secrets. Review third-party code before running it. Test hooks (`window.__GAME__`) exist only in `--mode test` builds; production builds fail if they leak.

## Architecture rules (all games)
- Rules/simulation = pure, deterministic, seeded module with unit + property tests. Presentation reads state and events, never writes back.
- Fixed-timestep simulation with an accumulator. Never clamp a variable `dt` for game time.
- Real-time online games use deterministic fixed-point sims + rollback (`rollback-netcode`). Durable Objects carry only low-frequency traffic (free-tier WebSocket messages count as requests).

## Cloud vs local
This cloud session does design, code, tests, backend, CI and docs. A **local machine** (AGY, local Opus, Blender, the downloaded reference videos) does video analysis and asset production per `games/thumb-war/docs/01-LOCAL-WORK-ORDER.md`, and returns work on `local/*` branches. Check for new `local/*` branches when resuming (`resume-project`).

## Where things are
| Need | Path |
|---|---|
| Studio overview / setup | `README.md`, `STUDIO_SETUP.md` |
| Skills (vendored + studio) | `.claude/skills/` — inventory: `docs/SKILL_INVENTORY.md`; reinstall: `node scripts/install-skills.mjs` |
| Agents | `.claude/agents/` — guide: `docs/AGENT_GUIDE.md` |
| Plugins | `docs/PLUGIN_INVENTORY.md` |
| Templates | `templates/<profile>/` — new game: `node scripts/new-game.mjs <slug> --template <profile>` |
| Playtest harness | `packages/testing-tools/src/harness.ts` (copied into each template; `node scripts/sync-shared.mjs --check`) |
| Thumb War next phase + session prompts | `games/thumb-war/docs/02-PHASE-1-HANDOFF.md` |
| Engine choice / hosting / testing | `docs/ENGINE_SELECTION.md`, `docs/FREE_HOSTING_GUIDE.md`, `docs/TESTING_GUIDE.md` |
| Lifecycle & templates for docs | `docs/LIFECYCLE.md`, `docs/GAME_DESIGN_TEMPLATE.md`, `docs/ART_DIRECTION_TEMPLATE.md` |
| What is verified | `docs/INSTALLATION_REPORT.md` |
| Environment check | `bash scripts/verify-environment.sh` |

## Cloud environment facts (verified 2026-12-18)
Node 22, Python 3.13, ffmpeg, ImageMagick, Chromium + Playwright 1.63 at `/opt/pw-browsers` (templates pin `@playwright/test` 1.63.0 to match). WebGL2 works via SwiftShader (software, slow: use quality flags in tests); **WebGPU is unavailable** in headless Chromium here; no GPU; no Blender.
