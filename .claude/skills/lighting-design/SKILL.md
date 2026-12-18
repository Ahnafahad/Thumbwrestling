---
name: lighting-design
description: "Designs cinematic, readable lighting: key/fill/rim, environment light, shadows, tone mapping and exposure, within mobile budgets. Use when scenes look flat, muddy, washed out or inconsistent."
---

<!-- Generated from scripts/dev/studio-skills.spec.mjs — edit the spec, then run node scripts/dev/gen-studio-skills.mjs -->

# Lighting Design (studio skill)

**When to use:** Setting up or fixing a scene's light.

**Inputs needed:** Art direction, target devices.

**Related skills:** `threejs-lighting`, `threejs-lighting-and-gi`, `threejs-shadow-systems`, `threejs-exposure-color-grading`, `threejs-materials-lighting`.

## Workflow
1. One dominant key light direction; a fill from the environment; rims to separate characters (team colours if relevant).
2. Pick a tone mapper deliberately; check exposure on mid-grey and skin.
3. Shadows: one shadow-casting light on mobile unless measured otherwise.

## Outputs
Lighting setup in code + before/after screenshots.

## Testing & review
Pixel stats (mean luma, contrast) in playtest within target bands; visual review.

## Needs Creative Director approval
Mood changes.

## Failure handling
If shadows cost too much on mobile, bake or fake (blob shadows) and say so.
