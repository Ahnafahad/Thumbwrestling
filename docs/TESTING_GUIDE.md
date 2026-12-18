# Testing guide — the playtest lab

**Rule:** a game works when it has been *played*, not when it compiles.

## Layers (every template has all of them)
| Layer | Tool | Command | What it proves |
|---|---|---|---|
| Types | `tsc --noEmit` | `npm run typecheck` | contracts hold |
| Rules unit tests | Vitest | `npm test` | each rule does what the bible says |
| Property tests | fast-check (`import * as fc from 'fast-check'`) | `npm test` | invariants for *any* input (positions in bounds, determinism) |
| Balance simulation | Vitest + bots | `npm test` | hundreds of seeded bot runs meet design targets |
| Production build | Vite + `scripts/check-prod-build.mjs` | `npm run build` | builds, and **test hooks are absent** from `dist/` |
| Playtest | Playwright + studio harness | `npm run playtest` | real keyboard/touch input plays the game: start → core verb → score → game over → restart; zero console errors; canvas not blank; mobile viewport |
| Evidence report | `scripts/run-playtest.mjs` | `node scripts/run-playtest.mjs <game>` | everything above + screenshots + JSON report in `studio/reports/<game>/` |

## How playtests see a canvas game
- **Test build only** (`vite build --mode test`): the compile-time flag `__TEST_HOOKS__` exposes `window.__GAME__.getState()`; URL params like `?seed=`, `?lives=`, `?round=`, `?low` make runs reproducible. Production builds strip all of it and the build fails if `__GAME__` leaks.
- **Bots press real keys:** the harness reads state, decides, and holds/releases actual keys (`steer()` / `pilot()` in the template specs). That tests input handling as well as rules.
- **Pixels:** `pixelStats()` screenshots the canvas and measures luma, contrast and colour variety in-page (works for WebGL without `preserveDrawingBuffer`). `expectNotBlank()` fails on black/flat frames.
- **Evidence:** `evidence()` saves named screenshots from *active gameplay*. Open and describe them; don't just count them.
- **FPS:** `sampleFps()` measures rAF rate. In the cloud this is **software WebGL** (SwiftShader), so 3D numbers are a floor, not the device experience. Use a game's `?low` quality flag in tests, never make assertions depend on wall-clock speed, and ask the CD for device checks.

## Multiplayer
Use separate `browser.newContext()` per player. Test: join, full game through UI, invalid/out-of-turn messages sent raw over the socket (must be rejected), disconnect/reconnect, and for real-time games a lossy-loopback harness (RTT/jitter/loss) with checksum comparison.

## CI
`.github/workflows/test.yml` runs typecheck, unit, build and playtests for each template plus harness-sync and the asset-pipeline self-test, and uploads reports as artifacts. No traces by default (`--trace off`); rerun a failing test locally with `--trace on`.

## When a test fails
Use `superpowers:systematic-debugging`. Never weaken an assertion, skip or quarantine a test to get green. If the cloud environment is the cause (e.g. software GL speed), change *how* the test measures, not *what* it requires, and document it.
