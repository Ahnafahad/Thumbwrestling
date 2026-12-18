---
name: game-balance
description: "Analyzes fairness and difficulty: win rates, dominant strategies, difficulty curves, catch-up mechanics, with targets and fixes. Use when something feels unfair, too easy/hard, or before locking numbers."
---

<!-- Generated from scripts/dev/studio-skills.spec.mjs — edit the spec, then run node scripts/dev/gen-studio-skills.mjs -->

# Game Balance (studio skill)

**When to use:** After rules exist in code, before content lock, after any numbers change.

**Inputs needed:** Rules module, bot players, design targets from the bible.

**Related skills:** `balance-simulation` (runs the numbers), `tower-defense` (wave-curve checker), `rpg` (stat curves).

## Workflow
1. State targets as numbers (e.g. each style pair 45–55% win rate; no move > 35% of finishes).
2. Run `balance-simulation`; read distributions, not averages.
3. Find dominant strategies and degenerate loops; propose the smallest numeric change; re-run.
4. Record every change with before/after data in DECISIONS.md.

## Outputs
Balance report under `games/<slug>/reports/balance/`, updated `[TUNE]` numbers.

## Testing & review
Balance gate test in the game's unit suite that fails when targets are violated.

## Needs Creative Director approval
Changes that alter the feel of a pillar (not routine numeric tweaks).

## Failure handling
If bots are too weak to reveal imbalance, improve bots before trusting the data.
