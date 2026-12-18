---
name: character-design
description: "Designs original characters and reference sheets (silhouette, proportions, palette, expressions, poses, rig needs) for 2D or 3D. Use for player avatars, opponents, mascots or customizable characters."
---

<!-- Generated from scripts/dev/studio-skills.spec.mjs — edit the spec, then run node scripts/dev/gen-studio-skills.mjs -->

# Character Design (studio skill)

**When to use:** A character is needed and art direction exists.

**Inputs needed:** Art direction, camera distance, gameplay readability needs.

**Related skills:** `art-direction`, `create-game-assets`, `procedural-modeling`.

## Workflow
1. Silhouette test first: the character must read as a black shape at gameplay size.
2. Define proportions, palette, key poses/expressions and what changes with cosmetics.
3. Write a reference-sheet spec and generation prompts (for the user's image tools) or a Blender brief; include rig/bone and socket requirements.

## Outputs
Character sheet spec, prompts/brief, rig requirements.

## Testing & review
Silhouette and readability check in `visual-review` at real screen size.

## Needs Creative Director approval
Final look of any main character.

## Failure handling
Reject designs that resemble existing IP; iterate until original.
