---
name: visual-review
description: "Evidence-based critique of graphics using screenshots captured during active gameplay: composition, silhouette, lighting, materials, palette, UI hierarchy, readability and art-direction match, scored against the target. Use after visual changes or before release."
---

<!-- Generated from scripts/dev/studio-skills.spec.mjs — edit the spec, then run node scripts/dev/gen-studio-skills.mjs -->

# Visual Review (studio skill)

**When to use:** Visual changes; milestone reviews.

**Inputs needed:** Gameplay screenshots (from `playtest-game`), ART_DIRECTION.md.

**Related skills:** `threejs-visual-validation`, `threejs-aaa-graphics-builder` (10-category review), `game-visuals`.

## Workflow
1. Use at least 4 screenshots from active gameplay (never just the menu), plus mobile.
2. Score 1–5 on: readability, silhouette, lighting, materials, palette cohesion, UI hierarchy, juice, art-direction match. Cite the screenshot for each score.
3. List the 3 highest-impact fixes.
4. Be honest: call prototype art prototype art. Never claim AAA without side-by-side evidence.

## Outputs
`studio/reports/<game>/visual-review-<date>.md`.

## Testing & review
Scores reference screenshot files that exist.

## Needs Creative Director approval
None.

## Failure handling
If screenshots are blank or from menus only, rerun the playtest first.
