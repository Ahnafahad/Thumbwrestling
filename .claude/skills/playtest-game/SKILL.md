---
name: playtest-game
description: "Studio playtest workflow: build a test build, play the real game with real inputs via Playwright bots (keyboard, mouse, touch), verify state and pixels, capture active-gameplay screenshots, measure FPS, and write a report. Use after any gameplay change and before claiming anything works."
---

<!-- Generated from scripts/dev/studio-skills.spec.mjs — edit the spec, then run node scripts/dev/gen-studio-skills.mjs -->

# Playtest Game (studio skill)

**When to use:** After every gameplay change; before any "done".

**Inputs needed:** A game folder with `npm run playtest` (all templates have one).

**Related skills:** `web-game-playtest`, `webapp-testing`, `threejs-qa-release`, `superpowers:verification-before-completion`.

## Workflow
1. Run `node scripts/run-playtest.mjs <game-dir>` (builds the test build, runs Playwright, copies results + screenshots to `studio/reports/<game>/`).
2. Read the report AND open the gameplay screenshots yourself; describe what you see.
3. Required coverage: start, core verb, scoring, failure/game over, restart, mobile touch, zero console errors, non-blank canvas.
4. For canvas/WebGL, assert on game state via `window.__GAME__` (test builds only) and pixel stats, not DOM alone.

## Outputs
`studio/reports/<game>/report.json`, screenshots, summary to the user with evidence.

## Testing & review
This skill is the test.

## Needs Creative Director approval
None.

## Failure handling
Software WebGL in the cloud is slow (≈ 9–60 fps): use the game's low-quality flag and real-time-independent assertions; never weaken a gameplay assertion to make it pass.
