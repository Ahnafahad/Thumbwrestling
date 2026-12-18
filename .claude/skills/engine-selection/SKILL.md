---
name: engine-selection
description: "Chooses the technical profile and stack for a game using docs/ENGINE_SELECTION.md (2D Phaser/Pixi, 3D three.js/R3F, React board/card, multiplayer models), justifying against requirements and free hosting. Use when starting a game or reconsidering its stack."
---

<!-- Generated from scripts/dev/studio-skills.spec.mjs — edit the spec, then run node scripts/dev/gen-studio-skills.mjs -->

# Engine Selection (studio skill)

**When to use:** New game, or a requirement the current stack cannot meet.

**Inputs needed:** Genre, perspective, devices, multiplayer model, art ambition.

**Related skills:** `gamedev-router`, `threejs-game-director`, `game-architecture`.

## Workflow
1. Read docs/ENGINE_SELECTION.md and score the candidate profiles on the matrix.
2. Prefer the fewest libraries; never a 3D engine for a 2D card game.
3. Present a recommendation + one alternative with trade-offs (effort, quality ceiling, perf, hosting).

## Outputs
Decision row in DECISIONS.md; template choice for `new-game`.

## Testing & review
The chosen template's `npm run verify` passes.

## Needs Creative Director approval
The final stack choice.

## Failure handling
If no template fits, scaffold from the closest one and document the deviation.
