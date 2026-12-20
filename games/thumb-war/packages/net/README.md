# @thumb-war/net

Rollback netcode for Thumb War (bible §13.2, §14, §16.3). Zero runtime dependencies.

| Module | What |
|---|---|
| `src/simlike.ts` | **The contract with `packages/sim`** (bible §13.3): `init / step / frame / checksum / serialize / deserialize / outcome`, optional `isValidInput`. |
| `src/session.ts` | `RollbackSession`: GGPO-style session for one bout. |
| `src/packet.ts` | Wire format: ≤ 8 inputs + ack + time-sync + checksum, 35 + n bytes. |
| `src/transport.ts` | `Transport` interface, loopback pair, seeded lossy simulator, `VirtualClock`. |
| `src/webrtc.ts` | DataChannel transport `{ ordered: false, maxRetransmits: 0 }` and `connectPeer` (non-trickle ICE, one SDP each way). |
| `src/replay.ts` | Binary match replay (Bo1/Bo3) and `verifyReplay` (re-simulation; used by the server's `/verify`). |
| `src/signaling.ts` | JSON message types for the matchmaker and room Durable Objects. |
| `src/harness.ts` | §16.3 harness: two headless peers over the lossy link, report generator. |
| `src/core.ts` | DOM-free subset (`@thumb-war/net/core`) for the Worker. |

## Session behaviour
- **Input delay** 2 f, adapted to RTT within 1–3 f (< 50 ms → 1, ≥ 150 ms → 3, hysteresis between). Growing the delay pads a
  neutral frame; shrinking it drops only a neutral frame, so a gesture is never lost or doubled.
- **Prediction:** remote input = `NO_INPUT` (inputs are sparse gesture events). Snapshots via `serialize` every frame.
- **Max rollback 8 f:** the session stalls instead of predicting further. A blackout therefore freezes the sim for both
  players within 8 frames ("reconnecting" after 0.5 s of silence, `disconnected` after 3 s, bible §14).
- **Packets:** newest 8 inputs every tick; if the remote's ack stops moving for 4 ticks (burst loss / blackout) the packet
  resends from the remote's gap instead.
- **Time sync:** each side estimates its lead (latency-corrected) and exchanges it; the leader skips at most 1 tick in 50 (≤ 2%).
- **Desync check:** checksum of each confirmed 30th frame is exchanged; a mismatch sets status `desynced` (stop and upload both replays).
- **Hostile remote:** malformed packets are dropped (`decodePacket` never throws); conflicting resends are counted, never applied;
  inputs further than 64 frames ahead are ignored.

## Using it from the client (session C)
```ts
const s = new RollbackSession({ sim, params: { seed: joined.seed, styleP1, styleP2, bout }, localPlayer: slot === 0 ? 1 : 2,
                                transport: peer.transport, clock: realClock });
// inside the fixed-timestep accumulator, once per 16.67 ms:
s.tick(recognizer.takeFrameInput());      // uint8, 0 = nothing
render(s.state);                          // may be a predicted state
if (s.status === 'reconnecting') showOverlay();
if (s.status === 'finished') upload(s.replayInputs());
```
- One session per bout; create the next one with `bout + 1` (packets carry the bout index).
- Keep ticking after `finished` for ~0.5 s so the other peer can confirm the last frames.
- **Events:** after a rollback the sim re-emits events for re-simulated frames. Presentation must de-duplicate by
  `(frame, type, player)` and must tolerate an event disappearing (a predicted hit that didn't happen), bible §4.10.

## Commands
```
npm test -w @thumb-war/net            # unit + property tests
npm run harness -w @thumb-war/net     # 1,000 bouts → evidence/netcode-harness.md (+ .json)
npm run test:browser -w @thumb-war/net  # real WebRTC bout in headless Chromium
```
The mock sim (`test/mock-sim.ts`) stands in for `packages/sim` until it lands; then swap it into the harness and rerun.
