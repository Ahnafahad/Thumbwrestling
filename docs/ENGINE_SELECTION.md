# Engine selection

Pick the **smallest stack that meets the game's real needs**. Candidate libraries are in [TOOL_CATALOG.md](TOOL_CATALOG.md);
they are options, never default installs.

## Decision matrix
| Game needs… | Profile | Template | Default stack | Add only when needed |
|---|---|---|---|---|
| 2D action, platformer, arcade, physics-lite | **A · 2D** | `2d-phaser` ✅ verified | Phaser 4 + TS + Vite | Matter.js / Planck (real physics), Easystar (grid paths), LDtk/Tiled (levels) |
| 2D with heavy custom rendering, many sprites, playable ads | A · 2D | (Pixi variant: not built yet) | PixiJS v8 + TS + Vite | — |
| 3D action / exploration / racing / visually ambitious | **B · 3D** | `3d-threejs` ✅ verified | three.js r187 (WebGL2) + TS + Vite | Rapier (rigid bodies), postprocessing, Yuka (steering), Recast (navmesh), Miniplex (ECS) |
| 3D with lots of React UI or declarative scenes | B · 3D | (R3F variant: not built yet) | React Three Fiber + Drei | React Three Rapier |
| Card / board / turn-based strategy | **C · Board** | (not built yet) | React + TS + Vite + pure rules engine | Motion (card animation), Zustand; XState only for genuinely complex flows; boardgame.io if you want its framework |
| Turn-based online | **D · Online TB** | (not built yet) | rules engine + Cloudflare Durable Object rooms + WebSocket + validation | Colyseus if self-hosting is acceptable |
| Real-time 1v1 reflex online (fighting, sports) | **D · Online RT** | Thumb War will be the reference implementation | deterministic fixed-point sim + rollback over WebRTC + TURN | — |
| Real-time many-player (shooter, MMO-lite) | D · Online RT | — | authoritative server (Colyseus/Socket.IO): **rarely free** | flag the hosting cost to the CD first |

## Hard rules
- Never use a 3D engine to show 2D cards. Never use React for a 60 fps game loop (React for menus is fine).
- Rules/simulation are engine-independent TypeScript (see `game-architecture`).
- WebGPU is not verifiable in the cloud test lab (headless Chromium has no WebGPU here). Target WebGL2 unless the CD accepts device-only verification.
- Add a dependency only if it saves more than it costs: check bundle size (gz), licence, maintenance (last release < 12 months), and that it works in the cloud test lab.

## Scoring a choice (write in DECISIONS.md)
`fit to genre (0–3) + quality ceiling (0–3) + mobile perf (0–3) + team familiarity (0–2) + test-lab verifiable (0–2) + hosting fit (0–2)`. Present the top two to the CD.
