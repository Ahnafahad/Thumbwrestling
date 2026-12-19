# Thumb War client: architecture

Bible references: §4.1 (loop), §4.10 (events), §5 (input), §6 (cameras), §9 (screens), §12 (art), §13 (stack).

## Module boundaries

| Module | Owns | Must not |
|---|---|---|
| `@thumb-war/input` (`packages/input`) | Pure gesture recognizer, §6.1 view mapping, keyboard map, 1-byte codec, per-frame queue | Touch the DOM, read clocks, know sim state |
| `src/input/bind.ts` | DOM pointer/keyboard events → recognizer → `FrameInputQueue` | Decide game rules |
| `src/sim/` | `api.ts` (the interface the client reads), `index.ts` (picks the implementation), `mock.ts` + `bot.ts` (temporary stand-ins), `match.ts` (Bo1/Bo3) | Import three.js or DOM |
| `src/loop/fixedStep.ts` | 60 Hz accumulator; returns render alpha | Clamp game time (only a 250 ms backlog guard for hidden tabs, reported in `dropped`) |
| `src/render/` | `style.ts` toon kit, `arena.ts`, `hand.ts` (rig contract, stand-in, CCD thumb IK), `fighters.ts`, `cameras.ts` | Write to sim state |
| `src/fx/` | `dispatcher.ts` dedupes events by (frame, type, player); `effects.ts` maps events to VFX, audio, camera trauma; `vfx.ts` pooled comic effects | Fire an effect twice for a re-simulated frame |
| `src/audio/` | Web Audio buses (sound / music / announcer), procedural placeholder sounds | Play before a user gesture |
| `src/ui/` | Screen stack (`screens.ts`), HUD (`hud.ts`), settings persistence (`settings.ts`), CSS | Poll sim internals beyond `SimView` |
| `src/config/framing.ts` | **Every** camera framing value and sim→world placement number | Be duplicated elsewhere |

## Data flow per frame

```
pointer/keys ─▶ recognizer ─▶ FrameInputQueue ─┐
                                               ├─▶ tick(): sim.step(state, p1Byte, p2Byte)  ×N per frame (60 Hz)
bot.next(view) ────────────────────────────────┘        │
                                                         ├─▶ sim.view(state) → prevView/curView
                                                         └─▶ sim.events(state) → EventDispatcher → VFX / audio / camera / HUD callouts
render: Fighters.update(prevView, curView, alpha) → IK thumbs to interpolated tips → CameraRig → composer
```

## Swapping in the real pieces

- **packages/sim (session A):** replace the two lines in `src/sim/index.ts` with an adapter over `@thumb-war/sim`
  that returns `SimView` and `SimEvent[]` as typed in `src/sim/api.ts`. Delete `mock.ts` and `bot.ts`.
  Input-byte contract the sim must honour is documented in `packages/input/src/byte.ts`
  (notably: `FLICK` is kick-out only and must be ignored when not pinned; `ACTION` is pin or kick-out).
- **packages/net (session B):** the loop calls `binding.queue.take()` once per tick; a rollback session
  takes those bytes instead of `tick()` calling `sim.step` directly. Effects are already deduped for rollback.
- **Final hands (local Blender):** load `hand_v1.glb`, call `adoptHandRig(gltf.scene, team, tone)` (validates the
  §12.4 names and applies the toon/rim/ink style) and `fighters.replaceRig(p, rig)`. Then retune
  `config/framing.ts` from the G1 grip measurements.

## Test hooks

`window.__GAME__` exists only in `vite build --mode test` builds (`__TEST_HOOKS__`); `scripts/check-prod-build.mjs`
fails the production build if it leaks. Test-only URL flags: `?seed=N`, `?low`, `?fast` (skip intro), `?idlebot`.

## Budgets (measured in the software-GL playtest, Side Profile, low quality)

About 55 draw calls (budget 60) and 56k triangles including the shadow pass (budget 60k). The stand-in hand is one
skinned mesh + one ink hull per hand, like the contract's final hand.
