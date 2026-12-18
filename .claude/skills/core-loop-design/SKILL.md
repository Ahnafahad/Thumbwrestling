---
name: core-loop-design
description: "Designs and evaluates the moment-to-moment, session and meta loops of a game, with timing targets and failure points. Use when defining what the player does every few seconds, why they replay, or when a game \"isn't fun\"."
---

<!-- Generated from scripts/dev/studio-skills.spec.mjs — edit the spec, then run node scripts/dev/gen-studio-skills.mjs -->

# Core Loop Design (studio skill)

**When to use:** Before mechanics are detailed, or when playtests show boredom, confusion or quitting.

**Inputs needed:** Pillars, target session length, platform.

**Related skills:** `prototype-fast` (vendored) for answering one fun question, `game-mechanics`, `game-balance`.

## Workflow
1. Write the three loops: micro (seconds: input → feedback), session (minutes: goal → challenge → reward), meta (days: progression).
2. For each loop: the decision the player makes, the feedback they get, the time it takes, what escalates.
3. Identify the "fun question" the loop depends on and how it will be tested (bot sim, playtest metric).
4. Check every loop step against the pillars; cut steps that serve none.

## Outputs
Loop section in the bible with timings and a test per loop.

## Testing & review
Each loop has a measurable target (e.g. median bout 15–25 s) checked by `balance-simulation` or playtests.

## Needs Creative Director approval
Changing session length or core verbs.

## Failure handling
If a loop has no meaningful decision, flag it as the top design risk rather than padding it with content.
