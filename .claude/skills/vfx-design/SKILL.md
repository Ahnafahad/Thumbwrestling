---
name: vfx-design
description: "Designs and implements VFX (particles, trails, impacts, flashes, screen effects) tied to gameplay events and effect tiers, within budgets. Use for hits, explosions, pickups, auras or \"make it pop\"."
---

<!-- Generated from scripts/dev/studio-skills.spec.mjs — edit the spec, then run node scripts/dev/gen-studio-skills.mjs -->

# Vfx Design (studio skill)

**When to use:** Events need visual feedback.

**Inputs needed:** Event list from the rules module, effect tiers, art direction.

**Related skills:** `threejs-aaa-vfx-builder`, `threejs-procedural-vfx`, `threejs-particles`, `threejs-bloom`, `game-feel`.

## Workflow
1. Map each gameplay event to an effect tier (small/medium/large).
2. Pool particles; no allocation per event. De-duplicate events by (frame, type, actor) so rollback/replay never double-fires.
3. Respect reduced-motion settings.

## Outputs
VFX module + event→effect table.

## Testing & review
Playtest screenshot during each large effect; perf budget during worst-case burst.

## Needs Creative Director approval
None beyond art direction.

## Failure handling
If an effect obscures gameplay, shrink it.
