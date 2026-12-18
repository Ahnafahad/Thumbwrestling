---
name: game-design-document
description: "Writes and maintains a game bible: one consolidated PRD + GDD + technical design with labelled decisions (LOCKED/PROPOSED/OPEN), [TUNE] numbers, build order and research traceability. Use to create, challenge, or update a game's core design document."
---

<!-- Generated from scripts/dev/studio-skills.spec.mjs — edit the spec, then run node scripts/dev/gen-studio-skills.mjs -->

# Game Design Document (studio skill)

**When to use:** A game needs its core document, a design changes, or research/playtests contradict the document.

**Inputs needed:** Concept, prior brainstorms, research reports, playtest data. Existing bible if any.

**Related skills:** `game-docs` (vendored; feature-folder GDD layout + checker), `core-loop-design`, `game-mechanics`.

## Workflow
1. If a bible exists, edit it in place with minimal diffs and add a Decision Log row; never regenerate it.
2. Otherwise use docs/GAME_DESIGN_TEMPLATE.md. Sections: one-page summary, challenge review of prior ideas, measurable experience targets, rules with numbers, controls, camera, feel, AI, modes/flows, onboarding, economy, art/audio, architecture, online, budgets, quality gates, open decisions, build order, risks, research traceability, decision log.
3. Challenge every inherited assumption: keep / change / cut / defer, each with a reason. Verify factual claims (licences, free tiers, library health) before writing them.
4. Label every number `[TUNE]` until a test or playtest backs it; label claims awaiting research `[VERIFY:<job>]`.
5. List OPEN decisions with a recommendation each and what they block.

## Outputs
`games/<slug>/docs/00-GAME-BIBLE.md` (or targeted edits), Decision Log rows.

## Testing & review
Every experience target in the bible maps to a quality gate; every OPEN decision names what it blocks.

## Needs Creative Director approval
Moving any item from PROPOSED/OPEN to LOCKED.

## Failure handling
If facts cannot be verified (network, access), mark them `[UNVERIFIED]` rather than asserting.
