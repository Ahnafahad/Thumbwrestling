---
name: game-mechanics
description: "Specifies mechanics as implementable rules: states, frame data or timings, costs, interactions and edge cases, ready for a deterministic rules module. Use when turning a design idea into exact rules."
---

<!-- Generated from scripts/dev/studio-skills.spec.mjs — edit the spec, then run node scripts/dev/gen-studio-skills.mjs -->

# Game Mechanics (studio skill)

**When to use:** A mechanic is agreed in principle and needs to become code.

**Inputs needed:** Core loop, pillars, references.

**Related skills:** Genre skills (`platformer`, `card-game`, `rpg`, `puzzle`, `roguelike`, `tower-defense`, `fps-shooter`, `survival-crafting`, `visual-novel`), `input-systems`.

## Workflow
1. Write each mechanic as: trigger → state changes → costs → outputs/events → interactions with every other mechanic.
2. Use frames (60 Hz) for real-time timings; document startup/active/recovery where relevant.
3. Enumerate edge cases (simultaneous events, timeouts, empty resources, ties).
4. Make it testable: name the unit tests and properties that will prove it.

## Outputs
Mechanics tables in the bible; test list for the rules module.

## Testing & review
Each mechanic has unit tests and at least one property test in the game's rules package.

## Needs Creative Director approval
Adding a new core verb or input.

## Failure handling
If two mechanics conflict, document both resolutions and ask the CD with a recommendation.
