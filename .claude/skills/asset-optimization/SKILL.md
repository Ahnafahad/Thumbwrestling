---
name: asset-optimization
description: "Optimizes models, textures and audio for the web: glTF Transform (dedup, weld, simplify, meshopt, KTX2/WebP), image resizing with sharp, audio to Opus with FFmpeg, plus manifest and licence records. Use before shipping assets or when downloads are large."
---

<!-- Generated from scripts/dev/studio-skills.spec.mjs — edit the spec, then run node scripts/dev/gen-studio-skills.mjs -->

# Asset Optimization (studio skill)

**When to use:** New assets arrive, or download size/memory exceeds budget.

**Inputs needed:** Raw assets, budgets, `assets/asset-catalog.json` or the game's manifest.

**Related skills:** `threejs-assets`, `create-game-assets`, `threejs-gltf-loading`.

## Workflow
1. Run `node scripts/optimize-assets.mjs <in> <out>` (models via @gltf-transform/cli, images via sharp, audio via ffmpeg).
2. Record source, licence, author and modifications in the manifest.
3. Compare before/after sizes; re-check visuals.

## Outputs
Optimized files + size report + manifest entries.

## Testing & review
Manifest has an entry for every shipped asset; no asset over budget.

## Needs Creative Director approval
Using any non-CC0 asset (licence must allow redistribution).

## Failure handling
If a tool is missing, run `scripts/verify-environment.sh` and use the documented fallback.
