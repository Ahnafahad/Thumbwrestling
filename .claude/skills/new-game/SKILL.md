---
name: new-game
description: "Starts a new original game: creative discovery interview in small groups, concept, scope, then scaffolds an independent project from a studio template. Use for \"make a new game\", \"start a game about…\", or a fresh idea with no game folder yet."
---

<!-- Generated from scripts/dev/studio-skills.spec.mjs — edit the spec, then run node scripts/dev/gen-studio-skills.mjs -->

# New Game (studio skill)

**When to use:** A new game idea arrives and no `games/<name>/` exists for it.

**Inputs needed:** The idea (one line is enough). Optional: references, platforms, deadline.

**Related skills:** `superpowers:brainstorming`, `engine-selection`, `game-design-document`, `game-loop` (vendored, for jam-sized games).

## Workflow
1. Ask discovery questions in **groups of at most 3**, in this order, skipping anything already answered: (1) fantasy & genre, intended feeling, single vs multiplayer; (2) camera/perspective, visual style, audience; (3) devices, scope/quality bar, hosting constraints.
2. Write a one-paragraph concept + 3–5 pillars + anti-pillars. Ask the CD to confirm.
3. Run `engine-selection` to choose a profile; present 2 options with a recommendation.
4. Scaffold: `node scripts/new-game.mjs <slug> --template <profile>`. Verify it builds and the smoke playtest passes before anything else.
5. Create `games/<slug>/docs/00-GAME-BIBLE.md` with `game-design-document`, plus `DECISIONS.md` and `PROJECT_STATUS.md`.
6. Close with the next decision checkpoint.

## Outputs
`games/<slug>/` scaffold (passing `npm run verify`), bible draft, decision log.

## Testing & review
`npm run verify` in the new game folder must pass (typecheck, unit, build, playtest).

## Needs Creative Director approval
Concept & pillars, engine profile, camera, art direction, multiplayer model, any paid tool.

## Failure handling
If the template fails to build, fix the template first (it is shared); never hand over a broken scaffold.
