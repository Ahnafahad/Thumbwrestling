---
name: game-animation
description: "Plans and implements game animation: anticipation/active/recovery timing, procedural and IK animation, blending, squash/stretch, and frame-data alignment with gameplay. Use for character motion, attack timing or procedural rigs."
---

<!-- Generated from scripts/dev/studio-skills.spec.mjs — edit the spec, then run node scripts/dev/gen-studio-skills.mjs -->

# Game Animation (studio skill)

**When to use:** Anything moves for gameplay reasons.

**Inputs needed:** Mechanics frame data, rig contract.

**Related skills:** `threejs-animation`, `threejs-procedural-animation`, `game-feel`, `threejs-gltf-loading`.

## Workflow
1. Animation follows simulation, never the reverse: poses are derived from sim state + frame counters.
2. Anticipation communicates power: bigger wind-up for heavier moves.
3. Use IK for limbs driven by gameplay targets; clamp to anatomical limits from the rig contract.
4. Blend with framerate-independent damping.

## Outputs
Animation/pose module + slow-motion capture for review.

## Testing & review
Unit test that poses at key frames match expected joint angles; playtest screenshots at startup/active/recovery.

## Needs Creative Director approval
Feel of signature moves.

## Failure handling
If an animation hides a hitbox change, fix the animation, not the rules.
