---
name: game-architecture
description: "Designs modular game architecture: pure deterministic rules module, renderer/presentation split, fixed-timestep loop, event bus, test hooks gated from production, packages and data contracts. Use when structuring a game or refactoring a tangled one."
---

<!-- Generated from scripts/dev/studio-skills.spec.mjs — edit the spec, then run node scripts/dev/gen-studio-skills.mjs -->

# Game Architecture (studio skill)

**When to use:** Starting implementation, or when code mixes rules and rendering.

**Inputs needed:** Bible, chosen stack.

**Related skills:** `threejs-gameplay-systems`, `phaser-core`, `rollback-netcode`, `superpowers:writing-plans`.

## Workflow
1. Rules are a pure module (no DOM, no engine import, seeded RNG), unit- and property-tested.
2. Presentation reads rules state and events; never writes back.
3. Fixed-timestep accumulator for simulation; interpolation for rendering.
4. Test hooks behind a compile-time flag (`__TEST_HOOKS__`) stripped from production; build fails if they leak.
5. Write ARCHITECTURE.md with module boundaries and data contracts.

## Outputs
Package layout, ARCHITECTURE.md, interfaces.

## Testing & review
Rules tests run in Node without a browser; prod-build hook check passes.

## Needs Creative Director approval
Adding a runtime framework or backend service.

## Failure handling
If a dependency forces rules into the renderer, isolate it behind an interface.
