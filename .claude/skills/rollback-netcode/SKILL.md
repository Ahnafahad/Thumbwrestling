---
name: rollback-netcode
description: "Implements GGPO-style rollback netcode for deterministic 1v1 real-time games over WebRTC DataChannels: fixed-point sim, input delay, prediction, rollback/resimulation, redundancy, checksums, time sync, and a lossy loopback test harness. Use for fighting/reflex games online."
---

<!-- Generated from scripts/dev/studio-skills.spec.mjs — edit the spec, then run node scripts/dev/gen-studio-skills.mjs -->

# Rollback Netcode (studio skill)

**When to use:** A real-time competitive game goes online.

**Inputs needed:** A pure deterministic `step(state, inputs)`; input encoding (ideally ≤ 1 byte/frame).

**Related skills:** `multiplayer-design`, `multiplayer-test`, `game-architecture`.

## Workflow
1. Prove determinism first: golden replays with identical checksums in Node, Chromium and WebKit.
2. Session: local input delay D (1–3 f adaptive), predict remote = last input, keep state snapshots for the last N (8) frames, on remote input mismatch restore and resimulate.
3. Transport: unordered, unreliable DataChannel; each packet carries the last 8 inputs + ack; TURN fallback.
4. Time sync: if one peer runs ahead, slow it by ≤ 2%; stall if rollback would exceed N.
5. Checksum every 30 f; on mismatch abort and keep both replays.
6. Presentation de-duplicates events by (frame, type, actor) so rollbacks don't double-fire effects.

## Outputs
`packages/net` with transports (WebRTC, loopback, lossy-sim) and tests.

## Testing & review
Harness: 1,000 bouts across RTT 20–200 ms, jitter 0–40 ms, loss 0–5%: zero desyncs; rollback depth histogram reported.

## Needs Creative Director approval
TURN provider/account.

## Failure handling
On any desync, stop feature work: bisect with replays until fixed.
