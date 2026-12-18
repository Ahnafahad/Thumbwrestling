---
name: art-direction
description: "Establishes a game's visual identity: style pillars, palette, lighting mood, shape language, readability rules, reference board and technical-art budget, evaluated against gameplay screenshots. Use before producing art or when visuals feel incoherent."
---

<!-- Generated from scripts/dev/studio-skills.spec.mjs — edit the spec, then run node scripts/dev/gen-studio-skills.mjs -->

# Art Direction (studio skill)

**When to use:** Before any production art; when the CD asks "how should it look"; when visuals conflict.

**Inputs needed:** Pillars, camera, platform budgets, references.

**Related skills:** `game-visuals`, `threejs-aaa-graphics-builder`, `threejs-reference-reading`, `create-game-assets`, `theme-factory`, `canvas-design`.

## Workflow
1. Offer 2–3 distinct directions, each with: one-line pitch, palette (hex), lighting, shape language, a mock frame (code-rendered or generated) and its production cost.
2. After the CD picks one, write `docs/ART_DIRECTION.md` from docs/ART_DIRECTION_TEMPLATE.md, including readability rules and the technical-art budget (tris, draw calls, texture memory, lights, particles, post).
3. Produce asset specs (dimensions, budgets, naming, sockets) for anyone making art, including the local Blender session.

## Outputs
`docs/ART_DIRECTION.md`, asset specs, reference frames.

## Testing & review
`visual-review` against the direction on real gameplay screenshots.

## Needs Creative Director approval
Choosing the direction; any departure from it.

## Failure handling
If a direction cannot hit the performance budget, say so before the CD chooses it.
