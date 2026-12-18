---
name: balance-simulation
description: "Runs thousands of seeded bot-vs-bot or bot-vs-rules simulations of a pure rules module to measure win rates, durations, strategy dominance and difficulty curves, as a Vitest gate and a CLI report. Use whenever numbers change."
---

<!-- Generated from scripts/dev/studio-skills.spec.mjs — edit the spec, then run node scripts/dev/gen-studio-skills.mjs -->

# Balance Simulation (studio skill)

**When to use:** Rules or numbers change; before locking balance.

**Inputs needed:** Pure rules module, bots, targets.

**Related skills:** `game-balance`, `ai-behavior-trees-utility-ai`, `game-ai`.

## Workflow
1. Bots must use only observable state and human-like reaction delays, otherwise results are meaningless.
2. Run N seeded matches (≥ 1,000; 20k for locks) in Node; record distributions.
3. Encode targets as a test so regressions fail CI.

## Outputs
Report (`reports/balance/*.json` + summary) and a balance test.

## Testing & review
The balance test itself.

## Needs Creative Director approval
None.

## Failure handling
If a run is non-deterministic, that is a determinism bug: fix before balancing.
