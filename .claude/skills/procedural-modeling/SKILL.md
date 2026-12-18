---
name: procedural-modeling
description: "Builds 3D models in code (three.js BufferGeometry, lathe/extrude/sweep, instancing) or Blender Python, to a rig/socket contract and triangle budget. Use when a game needs geometry without external model files."
---

<!-- Generated from scripts/dev/studio-skills.spec.mjs — edit the spec, then run node scripts/dev/gen-studio-skills.mjs -->

# Procedural Modeling (studio skill)

**When to use:** Stand-in or final meshes can be generated procedurally.

**Inputs needed:** Art direction, budgets, rig contract if animated.

**Related skills:** `threejs-procedural-geometry`, `threejs-procedural-architecture`, `threejs-procedural-vegetation`, `threejs-geometry`, `threejs-aaa-graphics-builder`.

## Workflow
1. Start from the contract (names, pivots, sockets, budgets) so the result is swappable with authored art.
2. Generate geometry deterministically (seeded); expose parameters; compute normals and UVs properly.
3. Measure triangles and draw calls in a playtest; screenshot from gameplay camera.

## Outputs
Generator module + screenshots + budget numbers.

## Testing & review
Unit test for vertex/triangle counts and bone names; visual review screenshot.

## Needs Creative Director approval
None for stand-ins; art direction sign-off for final assets.

## Failure handling
If quality cannot reach the art direction procedurally, write a Blender brief for the local session instead.
