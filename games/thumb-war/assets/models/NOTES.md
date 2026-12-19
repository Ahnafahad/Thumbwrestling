# Hand v1 Notes (`hand_v1.glb` & `hand_v1_lod1.glb`)

Built procedurally in Blender 5.2.3 via [`build_hand_v1.py`](build_hand_v1.py) on top of the exact anatomical proportions, bone axes, and neutral grip angles from [`../blockout/build_blockout.py`](../blockout/build_blockout.py) and [`../blockout/metrics.json`](../blockout/metrics.json), following [`../../docs/00-GAME-BIBLE.md`](../../docs/00-GAME-BIBLE.md) §12.4 and [`../../docs/ART_DIRECTION.md`](../../docs/ART_DIRECTION.md).

---

## 1. Deliverables & Budgets

| Asset | Path | Tris (Budget) | Size (Budget) | Notes |
|---|---|---:|---:|---|
| Primary hand | [`hand_v1.glb`](hand_v1.glb) | `7,608` (`<= 12,000`) | `372,324 B` (`< 5 MB`) | Single skinned mesh (`Hand`), 5 manifold shells (continuous forearm+palm+thumb + 4 separate finger shells for outline separation) |
| LOD1 hand | [`hand_v1_lod1.glb`](hand_v1_lod1.glb) | `5,200` (`<= 6,000`) | `274,236 B` (`< 5 MB`) | Decimated collapse LOD1 (`Hand_LOD1`), identical rig/sockets/material/clips |
| 2x2 Turntable Sheet | [`../previews/hand_v1.png`](../previews/hand_v1.png) | — | `166,308 B` (`<= 300 KB`) | `1024x1024` side / top / front / 3/4, 3-step toon ramp (Tone A) + `2.4 mm` inverted-hull `#4a2618` ink outline |
| Two-hand Grip | [`../previews/hand_v1_grip_side.png`](../previews/hand_v1_grip_side.png) | — | `84,382 B` | `960x540` side profile of two `hand_v1.glb` instances placed at blockout `P1`/`P2` neutral transforms |

---

## 2. Rig, Sockets, Shading & Clips

- **Rest pose & bone placement:** Mirror-free single right hand, origin at `wrist` `(0, 0, 0)`, Y-up metres in glTF. Rest pose bakes the blockout's exact `neutral` pose (`wrist` flex `-3°`, ulnar dev `22°`, pronation `10°`; `thumb_cmc` `10°/40°`, `thumb_mcp` `15°`, `thumb_ip` `10°`; `index..pinky` neutral J-hook curl).
- **Exact §12.4 bones (17):** `wrist`, `thumb_cmc`, `thumb_mcp`, `thumb_ip`, `thumb_tip`, `index_01..03`, `middle_01..03`, `ring_01..03`, `pinky_01..03`.
- **Automatic skinning:** Blender `ARMATURE_AUTO` bone-heat solver run per shell (`PalmThumb` against `wrist` + `thumb_*`; each finger against its own `01..03` bones) to prevent cross-finger bleed, joined into one mesh, limited to 4 weights/vertex and normalized.
- **Sockets (bone-parented empties):**
  - `socket_tip` → `thumb_tip`
  - `socket_nail` → `thumb_ip`
  - `socket_ring` → `ring_01`
  - `socket_wrap` → `wrist`
- **Material & 3-tone albedo:** Single PBR material (`Mat_Hand_Neutral`, `metallicFactor = 0`, `roughnessFactor = 0.88`, backface-culled). Uses `COLOR_0` neutral 3-tone vertex colors (`1.00 / 0.87 / 0.70`) multiplied by a packed `512x512` bone-aligned ink crease texture (`Hand_Crease_Ink`: thumbnail arc, dorsal & palmar thumb IP creases, finger PIP/DIP creases, palmar wrist ticks, thenar arc) so clients can drive any of the 6 skin tones via material tint.
- **Clips (4):** `grip_idle` (2.0 s loop, subtle wrist & finger breathing), `grip_tense` (1.0 s loop), `celebrate` (1.5 s), `defeat` (1.5 s). Exported with `export_animation_mode='ACTIONS'`, `export_force_sampling=False`, `export_anim_slide_to_zero=True` so **zero** animation channels target `thumb_*` bones (leaving thumb IK clean).

---

## 3. Validation Output

Verified programmatically in `build_hand_v1.py` after final edits via raw GLB binary JSON chunk inspection + Blender 5.2.3 round-trip `import_scene.gltf`:

- **`hand_v1.glb`:** `7,608` tris, `372,324` bytes, `17` exact bones, `1` skinned mesh (`Hand`), `1` material (`Mat_Hand_Neutral`), attributes `['POSITION', 'NORMAL', 'TEXCOORD_0', 'COLOR_0', 'JOINTS_0', 'WEIGHTS_0']`, sockets `{'socket_tip': 'thumb_tip', 'socket_nail': 'thumb_ip', 'socket_ring': 'ring_01', 'socket_wrap': 'wrist'}`, clips `['celebrate', 'defeat', 'grip_idle', 'grip_tense']`, `0` thumb channels in any clip.
- **`hand_v1_lod1.glb`:** `5,200` tris, `274,236` bytes, all assertions identical and passing.
- **Note:** External `gltf-validator` CLI via `npx` was not available as a runnable CLI binary in this environment; all structural, attribute, bone, socket, and clip assertions were verified via the GLB JSON parser and Blender re-import checks above.

---

## 4. What's Provisional / Known Weaknesses (Stage 1)

1. **Finger separation gap in side view:** Faithful adherence to the blockout's `FINGER_SPECS` spacing (`21 mm` Z pitch) and `mcp_spread` (`+5°, +3°, -3°, -5°`) leaves slight visible gaps between `index`, `middle`, `ring`, and `pinky` in [`hand_v1.png`](../previews/hand_v1.png) compared to the tighter stacked fingers in `board-mix.png`. In [`hand_v1_grip_side.png`](../previews/hand_v1_grip_side.png) the two-hand clasp still reads clearly; stage-2 polish could widen the Z cross-section slightly (`~1 mm`) if tighter finger contact is desired.
2. **Rest-pose symmetry in two-hand clasp:** Both hands share the single P1 neutral grip pose (`index..pinky` `40°–55°` MCP flex); in the blockout, P2's fingers were `5°–15°` tighter (`55°–60°`). Playing `grip_idle` or a minor P2 grip offset closes that gap cleanly in-engine.
3. **Forearm length:** Mesh extends `0.155 m` below `wrist` (`-Y`) weighted to `wrist`; if `wrist` pitches sharply during `celebrate`/`defeat`, the lower cuff moves rigidly with `wrist` (since §12.4 has no separate `forearm` bone). Keeping gameplay framing tight on the fist/wristband (`socket_wrap`) hides the cuff bottom as intended.
4. **Crease texture embedded in GLB:** `Hand_Crease_Ink` (`512x512`) is packed into the GLB `baseColorTexture` alongside `COLOR_0`; if the Three.js runtime replaces `MeshStandardMaterial` with a custom `ShaderMaterial`, it should sample `map` (or `vColor` + `map`) so the ink creases remain visible.
