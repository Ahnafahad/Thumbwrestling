---
name: economy-design
description: "Designs currencies, rewards, prices, progression tracks and sinks/faucets with simulations, keeping games fair and non-predatory. Use for coins, shops, unlocks, trophies or reward pacing."
---

<!-- Generated from scripts/dev/studio-skills.spec.mjs — edit the spec, then run node scripts/dev/gen-studio-skills.mjs -->

# Economy Design (studio skill)

**When to use:** The game has currencies, unlocks or progression.

**Inputs needed:** Session length, retention goals, monetization stance (default: none).

**Related skills:** `rpg` (stat curves), `balance-simulation`.

## Workflow
1. List faucets and sinks per currency; compute earn rate per session and time-to-unlock for each item.
2. Simulate 30 days of a casual and a heavy player; check no item takes absurdly long and nothing is pay-to-win.
3. Write prices and rates as data, `[TUNE]`-labelled.

## Outputs
Economy table + simulation report.

## Testing & review
Unit test asserting time-to-unlock bounds.

## Needs Creative Director approval
Any real-money mechanic (default answer: no); reward cadence changes.

## Failure handling
If a design drifts toward predatory patterns (loot boxes, energy timers), stop and flag it.
