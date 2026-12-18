---
name: narrative-design
description: "Develops story, characters, world, tone, dialogue and announcer/barks for original games, sized to the game. Use for lore, character voice, announcer lines, flavour text or branching stories."
---

<!-- Generated from scripts/dev/studio-skills.spec.mjs — edit the spec, then run node scripts/dev/gen-studio-skills.mjs -->

# Narrative Design (studio skill)

**When to use:** The game needs story, voice, flavour text or announcer lines.

**Inputs needed:** Pillars, tone, audience, art direction.

**Related skills:** `dialogue-systems`, `visual-novel` (vendored).

## Workflow
1. Write a tone sheet (3 adjectives, do/don't examples).
2. Draft character/world one-pagers only as deep as gameplay uses them.
3. Write lines in a data file (`content/lines.json`) with IDs for localization, not in code.
4. Read lines aloud for rhythm; cut 30%.

## Outputs
Tone sheet, line files with IDs, recording script for voice lines.

## Testing & review
Every line ID referenced in code exists; no orphan lines.

## Needs Creative Director approval
Tone, main characters, anything referencing real people or brands.

## Failure handling
Never imitate a real person, brand or existing franchise voice; rewrite until original.
