# Thumb War: code

Design lives in [`docs/00-GAME-BIBLE.md`](docs/00-GAME-BIBLE.md). This folder is an npm workspace:

| Path | What |
|---|---|
| `packages/sim` | The fight rules: pure, deterministic, integer-only `step(state, in1, in2)` at 60 Hz (bible §4). All tunables in `src/config.ts`. |
| `packages/bots` | Coach, Hustler, Lightning, Professor (bible §8): utility AI on the same 1-byte inputs, reaction-delayed perception. |
| `tools/balance` | Runs N bot-vs-bot bouts on worker threads and writes the §16.4 report. |
| `tests/golden` | Golden replays (`replays.json`) and their verifier, shared by Node and the browser bundle. |
| `tests/browser` | Playwright: the same golden replays in Chromium and WebKit (§16.2). |
| `lookdev/` | Art-direction decision aids only; not game code. |

```bash
npm install
npm run typecheck
npm test                      # unit + property + golden (Node). PROP_RUNS=3000 npm test for a long property run
npm run test:browser          # golden replays in Chromium (+ WebKit when installed)
npm run balance -- --bouts 20000 --md docs/balance/latest.md
npm run golden:update         # only after an INTENDED rules/number change
```

Node 22 runs the TypeScript directly (type stripping), so there is no build step for the sim. Rules for changing
the sim: keep it integer-only (no `Math.sqrt/sin/random`, no floats in state), keep P1/P2 symmetric (a property test
swaps the seats and expects a mirrored bout), and regenerate golden replays only for intended changes.
