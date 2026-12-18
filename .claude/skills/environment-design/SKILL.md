---
name: environment-design
description: "Designs game spaces and worlds (arenas, levels, skies, props) for readability, mood and performance. Use for arenas, backgrounds, terrain or set dressing."
---

<!-- Generated from scripts/dev/studio-skills.spec.mjs — edit the spec, then run node scripts/dev/gen-studio-skills.mjs -->

# Environment Design (studio skill)

**When to use:** A play space or backdrop is needed.

**Inputs needed:** Art direction, camera, gameplay space needs.

**Related skills:** `level-design`, `threejs-terrain-and-landscapes`, `threejs-atmosphere-aerial-perspective`, `threejs-volumetric-clouds`, `game-visuals`.

## Workflow
1. Gameplay first: mark what must be readable; keep high contrast and detail away from play areas.
2. Block out with primitives, then light, then detail. Stay inside the budget at each step.
3. Screenshot from the real gameplay camera at each step.

## Outputs
Environment module or asset brief + screenshots.

## Testing & review
`visual-review` + perf budget check.

## Needs Creative Director approval
Final arena look.

## Failure handling
Cut detail before cutting readability or frame rate.
