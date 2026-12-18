# Tool catalog

Candidate technologies. Status: **✅ verified here** (installed and tested in this cloud environment) ·
**📦 template** (in a verified template) · **📚 catalog** (documented, install per game when needed) ·
**🖥 local** (runs on the local machine, not in the cloud). All are free / open source.

## Engines & rendering
| Tool | Use | Licence | Status |
|---|---|---|---|
| Phaser 4.3 | 2D engine | MIT | 📦 `2d-phaser` |
| PixiJS 8 | fast 2D rendering | MIT | 📚 |
| Excalibur.js | TS-first 2D engine | BSD-2 | 📚 |
| three.js r187 | 3D rendering (WebGL2, WebGPU) | MIT | 📦 `3d-threejs` |
| React Three Fiber 9 + Drei 10 | declarative 3D with React | MIT | 📚 |
| Babylon.js / PlayCanvas | alternative 3D engines | Apache-2 / MIT | 📚 |
| postprocessing / three EffectComposer | bloom, AA, grading | MIT | 📦 (EffectComposer) |
| Three.js TSL | node-based shaders (WebGPU-first) | MIT | 📚 (not verifiable in the cloud lab) |
| three.quarks | 3D particle systems | MIT | 📚 |

## Physics, AI, architecture
| Tool | Use | Licence | Status |
|---|---|---|---|
| Rapier (3D/2D, compat & deterministic builds) | rigid-body physics | Apache-2 | 📚 |
| Matter.js / Planck.js | 2D physics | MIT / Zlib | 📚 |
| Easystar.js | grid pathfinding | MIT | 📚 |
| Yuka | steering, FSM, game AI | MIT | 📚 |
| recast-navigation-js | navmesh | MIT | 📚 |
| Miniplex | ECS | MIT | 📚 |
| XState / Zustand | state machines / UI state | MIT | 📚 |
| boardgame.io | turn-based framework | MIT | 📚 |
| LDtk / Tiled | level editors (formats) | MIT / GPL editor, free formats | 📚 |

## Multiplayer & backend
| Tool | Use | Licence / plan | Status |
|---|---|---|---|
| Cloudflare Workers + Durable Objects (SQLite) | rooms, matchmaking, persistence | free tier (100k DO requests/day incl. WebSocket messages) | 📚 (verify limits when deploying) |
| Cloudflare Realtime TURN / STUN | NAT traversal relay | 1,000 GB/month free; STUN free | 📚 |
| WebRTC DataChannels | P2P real-time | browser API | 📚 |
| Colyseus / Socket.IO / ws | authoritative servers | MIT | 📚 (`ws` resolvable) |
| Zod | message validation | MIT | 📚 |
| Supabase | Postgres + auth | free tier | 📚 (not planned) |
| Yjs | shared editing | MIT | 📚 |

## Animation, feel & audio
| Tool | Use | Licence | Status |
|---|---|---|---|
| Motion | UI/card animation | MIT | 📚 |
| GSAP | timelines | free (Webflow licence, incl. commercial) | 📚 |
| Lottie Web / Rive runtime | authored 2D animation | MIT | 📚 |
| Web Audio API (procedural SFX) | SFX without files | browser | 📦 both templates |
| Howler.js | sound management | MIT | 📚 |
| Tone.js | procedural music | MIT | 📚 |
| ZzFX | tiny procedural SFX | MIT | 📚 |

## Testing & profiling
| Tool | Use | Status |
|---|---|---|
| Playwright 1.63 (+ Chromium at /opt/pw-browsers) | browser playtests, screenshots, touch | ✅ |
| Vitest 5 | unit tests | ✅ |
| fast-check 5 | property tests (note: `import * as fc`) | ✅ |
| Studio harness | bot input, pixel stats, FPS, evidence | ✅ `packages/testing-tools` |
| Testing Library, axe-core | DOM/UI and accessibility tests | 📚 |
| Lighthouse | web perf audits (use `/opt/pw-browsers/chromium`) | 📚 |
| Spector.js, Stats.js | WebGL capture, FPS meter (dev only) | 📚 |
| k6 | load testing (local servers only, never third-party) | 📚 |

## Asset processing
| Tool | Use | Status |
|---|---|---|
| glTF Transform 4.5 (+ meshoptimizer) | optimize GLB | ✅ `packages/asset-pipeline` |
| sharp 0.35 | image resize/convert | ✅ |
| FFmpeg | audio/video conversion | ✅ |
| Pillow 13 / ImageMagick | Python/CLI image processing | ✅ |
| Blender (+ Python API) | modelling, rigging, renders | 🖥 local only (not installed in cloud) |
| LibreSprite | pixel art | 🖥 local |
| MediaPipe Hand Landmarker, Kalidokit | reference-video → joint angles (offline) | 🖥 local |

## Free asset sources (check every asset's licence; prefer CC0)
| Source | Typical licence | Notes |
|---|---|---|
| Kenney (kenney.nl) | CC0 | sprites, UI, 3D kits, audio |
| Poly Haven | CC0 | HDRIs, PBR textures, models |
| ambientCG | CC0 | PBR materials |
| Quaternius | CC0 (most packs) | stylized 3D; check each pack |
| Blender Studio demo files / Human Base Meshes | CC0 | base meshes (used as an option for Thumb War hands) |
| OpenGameArt, itch.io free assets, Freesound | **varies** (CC0, CC-BY, CC-BY-SA, custom) | record attribution in the manifest; avoid NC/ND for anything that might go commercial |

Record every third-party asset in `assets/asset-catalog.json` (studio) or the game's `assets/asset-manifest.json`.
