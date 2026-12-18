---
name: multiplayer-test
description: "Tests online games with independent browser contexts: joining, turn/real-time sync, invalid and out-of-turn actions, private-state leaks, disconnect and reconnect, latency/loss injection. Use for any multiplayer feature."
---

<!-- Generated from scripts/dev/studio-skills.spec.mjs — edit the spec, then run node scripts/dev/gen-studio-skills.mjs -->

# Multiplayer Test (studio skill)

**When to use:** Online features change.

**Inputs needed:** Local server + client (templates run both on localhost).

**Related skills:** `multiplayer-design`, `rollback-netcode`, `game-security-review`.

## Workflow
1. Start server and client; open two (or more) isolated browser contexts.
2. Play a full game through real UI inputs; assert both clients agree on state.
3. Send invalid messages directly over the socket; assert rejection and no state change.
4. Kill and restore a client connection; assert reconnection and correct state.
5. For real-time: run the lossy loopback harness.

## Outputs
Multiplayer section in the playtest report.

## Testing & review
Playwright multi-context spec in the game.

## Needs Creative Director approval
None for local tests.

## Failure handling
Any desync or accepted invalid action blocks release.
