# AI Game Development Studio (+ Thumb War)

A reusable, AI-driven game studio for **Claude Code on the web**: curated skills, specialist agents,
verified game templates, an automated playtesting lab and an asset pipeline. It currently hosts one
game in pre-production: **[Thumb War](games/thumb-war/docs/00-GAME-BIBLE.md)**.

## Start here
| You want to… | Do this |
|---|---|
| Continue Thumb War | Read [`games/thumb-war/docs/00-GAME-BIBLE.md`](games/thumb-war/docs/00-GAME-BIBLE.md) §17 (open decisions) and §18 (build order) |
| Give the local machine its work | [`games/thumb-war/docs/01-LOCAL-WORK-ORDER.md`](games/thumb-war/docs/01-LOCAL-WORK-ORDER.md) |
| Start a different game | Tell Claude your idea; the `studio-router` and `new-game` skills take it from there. Or run `node scripts/new-game.mjs <slug> --template 2d-phaser` |
| Check the studio works | `bash scripts/verify-environment.sh` |
| See what's installed and verified | [`docs/INSTALLATION_REPORT.md`](docs/INSTALLATION_REPORT.md) |

## What's inside
```
CLAUDE.md                 rules every session follows (routing, evidence, approvals, $0 budget)
.claude/skills/           134 skills: 105 vendored (pinned + reviewed) + 29 studio skills
.claude/agents/           11 specialist agents (director, designer, engineers, art, QA, security, release)
templates/                verified starters: 2d-phaser, 3d-threejs
packages/testing-tools/   Playwright playtest harness (bots, pixel checks, evidence, FPS)
packages/asset-pipeline/  glTF/texture/audio optimization with licence enforcement
scripts/                  install-skills, new-game, run-playtest, verify-environment, optimize-assets
studio/                   dashboard, project registry, generated reports
docs/                     catalogs, guides, templates, installation report
games/thumb-war/          the game: bible, local work order, research, (later) code and assets
```

## Using this as a template for other games
Mark the GitHub repo as a **template repository** (Settings → General → Template repository). For a
major new game, create a fresh repo from the template so games don't share history, then delete
`games/thumb-war/` in the new repo.

Details: [`STUDIO_SETUP.md`](STUDIO_SETUP.md).
