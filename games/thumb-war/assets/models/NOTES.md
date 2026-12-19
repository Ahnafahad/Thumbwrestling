# Hand v1 Notes (`hand_v1.glb` & `hand_v1_lod1.glb`)

Built procedurally in Blender 5.2.3 via [`build_hand_v1.py`](build_hand_v1.py) using the anatomical proportions and bone axes from [`../blockout/build_blockout.py`](../blockout/build_blockout.py) and [`../blockout/metrics.json`](../blockout/metrics.json), neutral finger J-hook angles from [`G1-grip-geometry.md`](../../../../tw-research/games/thumb-war/docs/research/G1-grip-geometry.md) (`fingers_neutral_deg`), and the [`00-GAME-BIBLE.md`](../../docs/00-GAME-BIBLE.md) §12.4 / [`ART_DIRECTION.md`](../../docs/ART_DIRECTION.md) specs.

---

## 1. Deliverables & Budgets

| Asset | Path | Tris (Budget) | Size (Budget) | Notes |
|---|---|---:|---:|---|
| Primary hand | [`hand_v1.glb`](hand_v1.glb) | `7,916` (`<= 12,000`) | `385,300 B` (`< 5 MB`) | Single skinned mesh (`Hand`), 5 manifold shells (continuous forearm+palm+thumb + 4 tight-stacked finger shells for outline separation) |
| LOD1 hand | [`hand_v1_lod1.glb`](hand_v1_lod1.glb) | `5,200` (`<= 6,000`) | `274,480 B` (`< 5 MB`) | Decimated collapse LOD1 (`Hand_LOD1`), identical rig/sockets/material/clips |
| 2x2 Turntable Sheet | [`../previews/hand_v1.png`](../previews/hand_v1.png) | — | `158,668 B` (`<= 300 KB`) | `1024x1024` side / top / front / 3/4, 3-step toon ramp (Tone A) + `2.4 mm` inverted-hull `#4a2618` ink outline |
| Two-hand Grip | [`../previews/hand_v1_grip_side.png`](../previews/hand_v1_grip_side.png) | — | `75,529 B` | `960x540` side profile of two `hand_v1.glb` instances placed in bare-hand clasp (`P1_WORLD_LOC` / `P2_WORLD_LOC`) |

---

## 2. Per-Joint Finger Angle Table (G1 vs. Model Rest Pose)

Read back directly from the re-imported `hand_v1.glb` and `hand_v1_lod1.glb` armatures (`REST_POSE_FINGER_CHECK`) and compared against `G1-grip-geometry.md` `fingers_neutral_deg` (`p2` tight bare-hand curl and `p1` near-hand curl):

| Finger | Joint / Axis | Model Rest (°) | G1 `p2` (°) | Diff vs `p2` (°) | G1 `p1` (°) | Diff vs `p1` (°) | Notes |
|---|---|---:|---:|---:|---:|---:|---|
| `index` | `mcp_spread` (`X`) | `0.00` | `+5.0` | `-5.0` | `+5.0` | `-5.0` | Closed within G1 `0–5°` intra-clasp range to eliminate inter-finger gaps |
| `index` | `mcp_flex` (`Z`) | `55.00` | `55.0` | `0.00` | `40.0` | `+15.0` | Exact match to G1 `p2` J-hook curl |
| `index` | `pip` (`Z`) | `95.00` | `95.0` | `0.00` | `90.0` | `+5.0` | Exact match to G1 `p2` |
| `index` | `dip` (`Z`) | `60.00` | `60.0` | `0.00` | `55.0` | `+5.0` | Exact match to G1 `p2` |
| `middle` | `mcp_spread` (`X`) | `0.00` | `+3.0` | `-3.0` | `+3.0` | `-3.0` | Closed within G1 `0–5°` intra-clasp range |
| `middle` | `mcp_flex` (`Z`) | `55.00` | `55.0` | `0.00` | `45.0` | `+10.0` | Exact match to G1 `p2` |
| `middle` | `pip` (`Z`) | `95.00` | `95.0` | `0.00` | `95.0` | `0.00` | Exact match to G1 `p1` & `p2` |
| `middle` | `dip` (`Z`) | `60.00` | `60.0` | `0.00` | `60.0` | `0.00` | Exact match to G1 `p1` & `p2` |
| `ring` | `mcp_spread` (`X`) | `0.00` | `-3.0` | `+3.0` | `-3.0` | `+3.0` | Closed within G1 `0–5°` intra-clasp range |
| `ring` | `mcp_flex` (`Z`) | `55.00` | `55.0` | `0.00` | `50.0` | `+5.0` | Exact match to G1 `p2` |
| `ring` | `pip` (`Z`) | `95.00` | `95.0` | `0.00` | `95.0` | `0.00` | Exact match to G1 `p1` & `p2` |
| `ring` | `dip` (`Z`) | `60.00` | `60.0` | `0.00` | `60.0` | `0.00` | Exact match to G1 `p1` & `p2` |
| `pinky` | `mcp_spread` (`X`) | `0.00` | `-5.0` | `+5.0` | `-5.0` | `+5.0` | Closed within G1 `0–5°` intra-clasp range |
| `pinky` | `mcp_flex` (`Z`) | `60.00` | `60.0` | `0.00` | `55.0` | `+5.0` | Exact match to G1 `p2` |
| `pinky` | `pip` (`Z`) | `90.00` | `90.0` | `0.00` | `90.0` | `0.00` | Exact match to G1 `p1` & `p2` |
| `pinky` | `dip` (`Z`) | `55.00` | `55.0` | `0.00` | `55.0` | `0.00` | Exact match to G1 `p1` & `p2` |

- **Max flexion deviation from G1 `p2` (`mcp_flex`, `pip`, `dip`):** `0.00°` across all 12 flexion joints.
- **Max flexion deviation from G1 `p1` (`mcp_flex`, `pip`, `dip`):** `15.0°` (`index` MCP `55°` vs `40°`), chosen intentionally so a single shared `hand_v1.glb` rest pose exhibits the stronger fist-like J-hook curl rather than an open-looking `40°` MCP.
- **Spread (`mcp_spread`):** Set to `0.00°` (within G1's `0–5°` intra-clasp spread note) and Z pitch tightened to `18.0–18.5 mm` (`1.11×` Z-aspect) so curled fingers sit flush without background slivers.

---

## 3. Rig, Sockets, Shading, Skinning & Clips

- **Exact §12.4 bones (17):** `wrist`, `thumb_cmc`, `thumb_mcp`, `thumb_ip`, `thumb_tip`, `index_01..03`, `middle_01..03`, `ring_01..03`, `pinky_01..03`.
- **Geometry & skinning:** Metaball shells built directly in the curled rest pose with reinforced dorsal knuckle mounds, palmar web cushions at MCP heads, and reinforced PIP/DIP joint volume (`M2`/`M3` ellipsoids) so knuckles do not pinch or collapse. Weighted per-shell via `ARMATURE_AUTO` (`0` cross-finger bleed), limited to 4 weights/vertex and normalized.
- **Deformation verification:** Both `hand_v1.glb` and `hand_v1_lod1.glb` tested on re-import at `clench_max` (`+14° MCP, +16° PIP, +12° DIP`) and `loosen_max` (`-12° MCP, -16° PIP, -12° DIP`) with `0` degenerate triangles.
- **Sockets (bone-parented empties):** `socket_tip` → `thumb_tip`, `socket_nail` → `thumb_ip`, `socket_ring` → `ring_01`, `socket_wrap` → `wrist`.
- **Material & 3-tone albedo:** Single PBR material (`Mat_Hand_Neutral`, `metallicFactor = 0`, `roughnessFactor = 0.88`), `COLOR_0` neutral 3-tone vertex colors (`1.00 / 0.87 / 0.70`) × packed `512x512` `Hand_Crease_Ink` texture (UV seam threshold tightened to `0.075` on fingers to prevent dorsal seam bleed).
- **Clips (4):** `grip_idle` (2.0 s loop), `grip_tense` (1.0 s loop), `celebrate` (1.5 s), `defeat` (1.5 s) — `0` thumb channels in any clip.

---

## 4. Validation Output

Verified programmatically in `build_hand_v1.py` after final edits via raw GLB binary JSON inspection + Blender 5.2.3 round-trip `import_scene.gltf`:

- **`hand_v1.glb`:** `7,916` tris (`<= 12,000`), `385,300` bytes (`< 5 MB`), `17` bones, `1` skinned mesh (`Hand`), `1` material (`Mat_Hand_Neutral`), attributes `['POSITION', 'NORMAL', 'TEXCOORD_0', 'COLOR_0', 'JOINTS_0', 'WEIGHTS_0']`, sockets `{'socket_tip': 'thumb_tip', 'socket_nail': 'thumb_ip', 'socket_ring': 'ring_01', 'socket_wrap': 'wrist'}`, clips `['celebrate', 'defeat', 'grip_idle', 'grip_tense']`, `0` thumb channels, `0.00°` max rest-pose flexion error vs G1 `p2`, `0` degenerate tris in `clench_max` and `loosen_max`.
- **`hand_v1_lod1.glb`:** `5,200` tris (`<= 6,000`), `274,480` bytes (`< 5 MB`), all assertions identical and passing.

---

## 5. Honest Verdict (vs. `G1-Y17YCir0Ki8-0030b.jpg` & `G1-xyCXJSDTTSk-0452.jpg`)

- **What matches well:**
  - In [`hand_v1.png`](../previews/hand_v1.png), all four views now read as a compact, strongly curled fist J-hook (`55–60°` MCP, `90–95°` PIP, `55–60°` DIP) with flush side-by-side fingers, zero inter-finger gaps, clean knuckle silhouette, and crisp PIP/DIP ink creases.
  - In [`hand_v1_grip_side.png`](../previews/hand_v1_grip_side.png), the two hands read as interlocked fists rather than flat open palms: `P2`'s four brown fingers hook cleanly around `P1`'s thumb–index web just like the tucked far hand in `G1-Y17YCir0Ki8-0030b.jpg`, and `P1`'s four peach fingers stack tightly without gaps across `P2`'s wrist/palm edge similar to `G1-xyCXJSDTTSk-0452.jpg`.
- **Remaining caveats:**
  - Because [`hand_v1_grip_side.png`](../previews/hand_v1_grip_side.png) uses a dead-on `+X` side camera (`(0.48, 0.0, 0.275)`), `P1`'s `02`/`03` segments bend straight away from the camera behind `01`, and `P1`'s `index`/`middle` PIP knuckles still project slightly right of `P2`'s forearm silhouette (since both hands share one symmetric rest pose rather than `P1` hooking PIP-to-PIP outside `P2`'s fingers as in `0030b.jpg`, where forearms also sit flatter at `~20°` without a table).
  - External `gltf-validator` CLI was not invoked (no standalone binary in environment); all checks ran via GLB JSON inspection and Blender 5.2.3 round-trip import.
