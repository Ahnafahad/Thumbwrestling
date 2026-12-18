---
name: multiplayer-design
description: "Chooses and designs the multiplayer model (turn-based authoritative, real-time rollback P2P, server-authoritative real-time), with validation, private-state filtering, reconnection and free-tier hosting fit. Use for any online feature."
---

<!-- Generated from scripts/dev/studio-skills.spec.mjs — edit the spec, then run node scripts/dev/gen-studio-skills.mjs -->

# Multiplayer Design (studio skill)

**When to use:** A game has online play.

**Inputs needed:** Genre latency needs, player count, hosting constraints (see docs/FREE_HOSTING_GUIDE.md).

**Related skills:** `rollback-netcode`, `multiplayer-test`, `game-security-review`, Cloudflare plugin skills (`durable-objects`, `workers-best-practices`).

## Workflow
1. Classify: turn-based → server-authoritative rooms (Durable Object); real-time 1v1 reflex → rollback P2P with TURN; real-time many-player → authoritative server (rarely free).
2. Validate every message (Zod or hand-written validators); never trust client results; filter private state per player.
3. Budget messages against free-tier request limits (DO WebSocket messages count as requests).
4. Design reconnection and disconnect outcomes.

## Outputs
Online section of the bible; protocol schema; hosting plan.

## Testing & review
`multiplayer-test` with independent browser contexts, invalid actions and disconnects.

## Needs Creative Director approval
Hosting provider and any account creation; public deployment.

## Failure handling
If a free tier cannot carry the design, say so with numbers; never silently move to paid.
