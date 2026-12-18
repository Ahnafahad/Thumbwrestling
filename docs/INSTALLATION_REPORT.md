# Installation report

**Session:** initial setup, Claude Code on the web, 2026-12-18. **Next step:** fresh-session verification (STUDIO_SETUP.md §4).
Each capability is listed with the evidence observed *in this session*.

Legend: **VERIFIED** · **INSTALLED BUT UNVERIFIED** · **MANUAL USER ACTION REQUIRED** · **UNSUPPORTED IN CLOUD** · **OPTIONAL / NOT INSTALLED**

## Environment audit
| Item | Finding |
|---|---|
| Container | 4 CPU, 15 GiB RAM, ~60 GB free disk, no GPU, Linux |
| Toolchain | Node 22.23, npm 10.9, pnpm, bun, Python 3.13 (Pillow 13), git 2.43, ffmpeg, ImageMagick |
| Browser | Chromium (Playwright 1.63, `/opt/pw-browsers`); WebGL2 via SwiftShader (software); **WebGPU unavailable** |
| Network | environment "Default": unrestricted; GitHub clone, npm and docs reachable; GitHub REST API scoped to this repo |
| Cloud environment | no setup script, no variables: none needed (skills are committed) |
| Local CLI-only features | `/plugin` installs, local MCP configs and desktop tools don't apply to cloud sessions; plugins are account-level |

## Capabilities
| Capability | Status | Evidence / note |
|---|---|---|
| 105 vendored skills (gamedev router + 37, three.js game 7, graphics 28, technical 26, Anthropic 6) | **VERIFIED** | Installed at pinned commits; harness listed them as available skills during the session; `install-skills.mjs --check` passes |
| Security review of vendored skills | **VERIFIED** | all 35 scripts grepped for network/exec/destructive patterns; the 3 paid-API generators (Tripo, Gemini, ElevenLabs) excluded |
| 29 studio skills incl. `studio-router`, `rollback-netcode` | **VERIFIED** | generated from spec; listed as available skills in-session |
| Proactive routing | **INSTALLED BUT UNVERIFIED** | CLAUDE.md "Route first" rule + router skill; confirm in a fresh session that it fires unprompted |
| 11 studio agents | **INSTALLED BUT UNVERIFIED** | files valid; agents load at session start, so verify in a fresh session |
| Plugins: Superpowers, frontend-design, Playwright MCP, feature-dev, pr-review-toolkit, commit-commands, claude-code-setup, Security Guidance | **VERIFIED** | components loaded in-session (Security Guidance hook fired on an edit) |
| Plugins: typescript-lsp, code-simplifier | **INSTALLED BUT UNVERIFIED** | no observable component yet |
| Context7 | **MANUAL USER ACTION REQUIRED** | authorize in claude.ai connector settings |
| Template `2d-phaser` (Phaser 4.3) | **VERIFIED** | typecheck ✓, 7 unit/property/balance tests ✓, prod build ✓ (no test hooks), 3 playtests ✓ (desktop full loop, mute, mobile touch), 61 fps; screenshots reviewed |
| Template `3d-threejs` (three r187) | **VERIFIED** | typecheck ✓, 5 tests ✓, build ✓, 2 playtests ✓ (desktop full loop with bot pilot, mobile drag); screenshots reviewed. Software GL ≈ 9 fps with bloom: tests use `?low` |
| Templates: card/board, turn-based strategy, turn-based multiplayer, real-time multiplayer, Pixi, R3F | **OPTIONAL / NOT INSTALLED** | deprioritized once Thumb War became the target; its real-time rollback stack will be the reference implementation. Build on request |
| Project generator `scripts/new-game.mjs` | **VERIFIED** | generated a game from `2d-phaser` into a scratch folder; the full pipeline passed on the copy |
| Playtest runner + evidence reports | **VERIFIED** | `studio/reports/{2d-phaser,3d-threejs}/report.json` + screenshots |
| Playtest harness (bots, pixel stats, FPS, evidence) | **VERIFIED** | used by both templates; sync check passes |
| Deterministic simulation harness / balance sims | **VERIFIED** | seeded rules + 300-run bot balance test in `2d-phaser` |
| Multiplayer local feasibility | **INSTALLED BUT UNVERIFIED** | WebRTC/TURN/DO designed in the bible §14 and the `rollback-netcode` skill; no multiplayer code yet (Thumb War P3) |
| Asset pipeline (glTF Transform 4.5 + meshopt, sharp → WebP, ffmpeg → Opus, manifest licence gate) | **VERIFIED** | `packages/asset-pipeline` self-test passes |
| Blender headless, LibreSprite | **UNSUPPORTED IN CLOUD** | not installed; done on the local machine (work order Part 2) |
| WebGPU rendering tests | **UNSUPPORTED IN CLOUD** | headless Chromium here has no `navigator.gpu`; WebGPU-first skills need device verification |
| Real-device mobile testing | **MANUAL USER ACTION REQUIRED** | cloud emulates Pixel 7 only; the CD checks preview builds on a phone |
| GitHub Actions CI | **INSTALLED BUT UNVERIFIED** | `.github/workflows/test.yml` committed; it runs on the next push to GitHub (check the Actions tab) |
| Environment verifier | **VERIFIED** | `bash scripts/verify-environment.sh` → OK |
| Dashboard | **VERIFIED** | built from real data; all tabs rendered in Chromium, search works, 9/9 screenshots load, 0 console errors |
| Secrets hygiene | **VERIFIED** | no secret-like files tracked; settings deny reading `.env` files |
| Costs incurred | **VERIFIED: $0** | no paid services, accounts or API keys used |

## Known limits and alternatives
- **Software WebGL**: 3D frame rates in the cloud are a floor. Use `?low` in tests; real performance is checked on devices.
- **Agents and routing**: need the fresh-session check (STUDIO_SETUP.md §4).
- **Large graphics-skill example textures** (71 MB) aren't committed: `node scripts/install-skills.mjs --heavy-assets` restores them.
