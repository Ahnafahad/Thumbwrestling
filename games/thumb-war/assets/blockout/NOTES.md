# Grip Blockout Notes (`grip-blockout.glb`)

Built from scratch in Blender 5.2.3 via [`build_blockout.py`](build_blockout.py) using the measured grip, joint angles, and key poses in [`G1-grip-geometry.md`](../../../../tw-research/games/thumb-war/docs/research/G1-grip-geometry.md) and [`B1-range-of-motion.md`](../../../../tw-research/games/thumb-war/docs/research/B1-range-of-motion.md), following the [`00-GAME-BIBLE.md`](../../docs/00-GAME-BIBLE.md) §12.4 bone contract.

---

## 1. Assumed Adult-Male Dimensions (Metres)

| Feature | Dimension (m) | Notes |
|---|---:|---|
| Thumb width (`TW`) | `0.0220` | Width across distal phalanx / IP joint (`2.2 cm`; G1 range `18–22 mm`) |
| Free thumb length (`TL`) | `0.0650` | Exposed length from radial web exit to tip (`6.5 cm`, `2.95 TW`; G1 `55–65 mm`, `2.8–3.2 TW`) |
| `thumb_cmc → thumb_mcp` | `0.0450` | 1st metacarpal; full CMC-to-tip = `0.107 m` (`4.86 TW`; G1 `4.5–5.2 TW`) |
| `thumb_mcp → thumb_ip` | `0.0340` | Thumb proximal phalanx |
| `thumb_ip → thumb_tip` | `0.0280` | Thumb distal phalanx (`thumb_tip` end bone stub = `0.008 m`) |
| Palm (`L × W × T`) | `0.092 × 0.082 × 0.026` | Wrist-to-MCP length, 2nd–5th metacarpal span, dorsal-palmar thickness |
| Index (`01 / 02 / 03`) | `0.044 / 0.026 / 0.021` | Capsule radii `0.0098 → 0.0076 m` |
| Middle (`01 / 02 / 03`) | `0.048 / 0.030 / 0.023` | Capsule radii `0.0098 → 0.0076 m` |
| Ring (`01 / 02 / 03`) | `0.045 / 0.028 / 0.022` | Capsule radii `0.0092 → 0.0070 m` |
| Pinky (`01 / 02 / 03`) | `0.036 / 0.021 / 0.018` | Capsule radii `0.0082 → 0.0064 m` |
| Forearm proxy length | `0.2700` | Extends `-Y` from `wrist` to elbow at table plane `Z = 0` (`0.27 × sin 50° = 0.207 m`) |

**Rig contract check:** Both `Armature_P1` (Hand A) and `Armature_P2` (Hand B) are **right hands** with exact §12.4 bone names:
`wrist`, `thumb_cmc`, `thumb_mcp`, `thumb_ip`, `thumb_tip`, `index_01..03`, `middle_01..03`, `ring_01..03`, `pinky_01..03`.
Thumb CMC rest basis uses `CMC_BASE_EULER_DEG = (75°, -50°, -10°)` in hand-local space (`X` = dorsal, `Y` = distal, `Z` = radial).

---

## 2. Measured Grip Spacing & Tip Reach (Metres)

Measured directly in Blender world space (`+Y` = forward from P1 toward P2, `+X` = P1 lateral outward, `+Z` = up):

| Metric | Measured (m) | In `TW` / `TL` | G1 Reference |
|---|---:|---|---|
| Thumb MCP base distance | `0.0721` | `3.28 TW` / `1.11 TL` | `~3.2 TW` / `~1.0 TL` (`2.5–3.2` bare, `3.2–3.6` WTWC) |
| Thumb CMC base distance | `0.0688` | `3.13 TW` / `1.06 TL` | Anatomical CMC inside thenar heel |
| Diagonal base angle (off reach axis) | `23.2°` | — | `~15–30°` diagonally opposite |
| Palm gap (inner face-to-face at center) | `0.0157` | `0.72 TW` | `~1.0 TW` bare-hand / `~0.2 TW` WTWC deep clasp |
| Neutral tip height above fist crown | `0.0618` | `0.95 TL` | `0.90 TL` (`0.85–0.98 TL`) |

### Tip Reach & Pose Offsets from Neutral (`neutral` P1 tip = `[+0.0141, -0.0201, +0.3394] m`)

| Pose | Offset `[fwd, lat, up]` (m) | Offset (`TL`) | G1 Expected (`TL`) | P1 Tip → P2 IP Dist (m) |
|---|---:|---:|---:|---:|
| `neutral` | `[+0.0000, +0.0000, +0.0000]` | `[0.00, 0.00, 0.00]` | `[0.00, 0.00, 0.00]` | `0.0617` |
| `windup` | `[-0.0690, +0.0011, -0.0152]` | `[-1.06, +0.02, -0.23]` | `[-0.35, +0.05, +0.15]` | `0.1215` |
| `lunge` | `[+0.0556, +0.0070, -0.0270]` | `[+0.86, +0.11, -0.42]` | `[+0.65, +0.05, -0.35]` | `0.0350` |
| `dodge_l` | `[-0.0110, +0.0391, -0.0049]` | `[-0.17, +0.60, -0.07]` | `[-0.10, +0.45, -0.10]` | `0.0918` |
| `tuck` | `[+0.0577, +0.0189, -0.0728]` | `[+0.89, +0.29, -1.12]` | `[+0.15, -0.15, -0.65]` | `0.0659` |
| `pin` | `[+0.0211, -0.0231, -0.0278]` | `[+0.32, -0.36, -0.43]` | `[+0.70, 0.00, -0.60]` | `0.0234` |
| `pinned` | `[+0.0308, +0.0028, -0.0518]` | `[+0.47, +0.04, -0.80]` | `[+0.20, 0.00, -0.75]` | `0.0430` |
| `kickout` | `[-0.0136, +0.0586, -0.0164]` | `[-0.21, +0.90, -0.25]` | `[-0.20, +0.35, -0.25]` | `0.1064` |

**Furthest tip reach from neutral (metres):**
- Forward: **`0.0577 m`** (`0.89 TL`; G1 `0.75 TL`)
- Back: **`0.0690 m`** (`1.06 TL`; G1 `0.40 TL` — larger here because CMC `10° → -15°` pivots around deep CMC rather than web exit)
- Lateral outward: **`0.0586 m`** (`0.90 TL` in `kickout`, `0.0391 m` / `0.60 TL` in `dodge_l`; G1 `0.50 TL`)
- Lateral inward: **`0.0231 m`** (`0.36 TL` in `pin`)
- Up above neutral: **`0.0000 m`** (neutral already stands at `0.95 TL` height; G1 `0.20 TL` above neutral)
- Down below neutral: **`0.0728 m`** (`1.12 TL` in `tuck`; G1 `0.65–0.75 TL`)

---

## 3. Joint Angles per Bone & Source

### A. Wrist & Forearm (Both Hands in `neutral`)

| Bone / Axis | Angle (°) | Source | Notes |
|---|---:|---|---|
| Forearm elevation to table | `50` | G1 `wrist_deg.forearm_to_table` | Seated table bout posture |
| Forearm inward yaw | `12` | Assumed (clasp alignment) | Aligns elbows on table with opposing palm-to-palm wrists |
| `wrist` flexion / extension | `-3` | G1 `wrist_deg.flex` | Slight extension (`3°`) |
| `wrist` ulnar deviation | `22` | G1 `wrist_deg.deviation` | Keeps fist crown closer to horizontal above `50°` forearm |
| `wrist` pronation | `10` | G1 `wrist_deg.pronation` | Mid-position handshake (`~80°` palm-to-table) |

### B. Non-Thumb Fingers (`neutral` base angles; `clench` adds `+3..+12°` PIP/DIP per G1)

| Hand & Finger | `*_01` MCP Flex (°) | `*_01` MCP Spread (°) | `*_02` PIP (°) | `*_03` DIP (°) | Source |
|---|---:|---:|---:|---:|---|
| P1 `index` | `40` | `+5` | `90` | `55` | G1 `fingers_neutral_deg` (Observed, high) |
| P1 `middle` | `45` | `+3` | `95` | `60` | G1 `fingers_neutral_deg` (Observed, high) |
| P1 `ring` | `50` | `-3` | `95` | `60` | G1 `fingers_neutral_deg` (Observed, high; sign ulnar) |
| P1 `pinky` | `55` | `-5` | `90` | `55` | G1 `fingers_neutral_deg` (Observed, medium; sign ulnar) |
| P2 `index` | `55` | `+5` | `95` | `60` | G1 `fingers_neutral_deg` (Observed, medium) |
| P2 `middle` | `55` | `+3` | `95` | `60` | G1 `fingers_neutral_deg` (Observed, medium) |
| P2 `ring` | `55` | `-3` | `95` | `60` | G1 `fingers_neutral_deg` (DIP observed; **MCP inferred / B1 clinical 0–90°**) |
| P2 `pinky` | `60` | `-5` | `90` | `55` | **Not observable in G1**; G1 symmetric estimate within B1 clinical (`MCP 0–90, PIP 0–100, DIP 0–80`) |

*Pose clench deltas on PIP/DIP (`0.4×` on MCP flex):* `neutral +0°`, `windup +0°`, `lunge +8°`, `dodge_l +3°`, `tuck +5°`, `pin +10°`, `pinned +6°`, `kickout +12°` (from G1 observation of `+5–15°` PIP/DIP squeeze during attacks/pins/escapes).

### C. Thumb & Dynamic Wrist Deltas Across All 8 Actions

| Pose (Action) | Hand | `thumb_cmc` Flex / Abd (°) | `thumb_mcp` (°) | `thumb_ip` (°) | `thumb_tip` (°) | Wrist Deltas `flex / dev / pron` (°) | Source |
|---|---|---:|---:|---:|---:|---:|---|
| `neutral` | P1 (B neutral) | `10 / 40` | `15` | `10` | `0` | `0 / 0 / 0` | G1 `poses[neutral]` |
| `windup` | P1 (B neutral) | `-15 / 50` | `5` | `0` | `0` | `-3 / -4 / 0` | G1 `poses[windup]` (wrist pitch assumed within G1 `<5°`) |
| `lunge` | P1 (B neutral) | `35 / 35` | `30` | `15` | `0` | `+4 / +2 / +6` | G1 `poses[lunge]` + G1 `wrist_and_clasp_motion` |
| `dodge_l` | P1 (B neutral) | `5 / 55` | `20` | `15` | `0` | `-4 / -2 / -6` | G1 `poses[side_dodge]` + assumed counter-roll |
| `tuck` | P1 (B neutral) | `40 / 20` | `50` | `65` | `0` | `+3 / 0 / 0` | G1 `poses[duck_tuck]` |
| `pin` | P1 pinning | `20 / 25` | `50` | `30` | `0` | `+18 / -12 / -5` | Adjusted from G1 `pin_pinning` + wrist flex/dev so A's pad lands on B's nail/IP |
| `pin` | P2 pinned | `30 / 35` | `60` | `60` | `0` | `+10 / -10 / +30` | Adjusted from G1 `pin_pinned` + `30°` pronation roll to flatten B to `0.15 TL` |
| `pinned` | P1 (B neutral) | `30 / 35` | `60` | `60` | `0` | `+10 / -10 / +30` | Same pinned posture applied to P1 (`0.15 TL` above fist) |
| `kickout` | P1 (B neutral) | `0 / 55` | `25` | `35` | `0` | `-6 / -8 / -18` | G1 `poses[kickout_escape]` + G1 `15–40°` wrist roll |

---

## 4. Non-Observable Joints & How They Were Filled

1. **`p2` pinky (`pinky_01..03`) & `p2` ring MCP (`ring_01`):** Occluded behind P1's palm/ring in all G1 close-ups. Filled with G1's symmetric clasp estimates (`pinky: 60° / -5° / 90° / 55°`, `ring: 55° / -3° / 95° / 60°`), verified within B1 clinical ROM (`MCP 0–90°`, `PIP 0–100°`, `DIP 0–80°`).
2. **Intra-clasp MCP spread (`0–5°`):** Not directly resolvable inside the tightly clasped fingers; signed outward from center (`+5°, +3°, -3°, -5°` for index → pinky) to keep capsules cleanly stacked without interpenetration.
3. **True anatomical 1st CMC saddle orientation (`CMC_BASE_EULER_DEG`):** The CMC lies beneath the thenar eminence, so G1 reports external metacarpal angles (`medium` confidence). Oriented at `(75°, -50°, -10°)` so `neutral` stands upright (`0.95 TL` height, slight forward/inward lean) and `lunge`/`windup`/`dodge_l` match G1 reach directions within B1 clinical CMC limits (`palmar abd 0–55°`, `radial abd 0–50°`, `flex 0–40°`).
4. **Far-hand wrist radioulnar deviation & pin clasp roll:** Partially occluded by sleeves/foreground hands; filled within G1's observed `15–40°` pronation roll and `10–20°` flex/deviation range (`+28°` pronation roll on the `pinned` hand to depress it beneath the pinning pad).
5. **P1 fingertip resting depth inside P2's palm:** Hidden inside the clasp; `55–60°` DIP flexion places P1's distal pads against P2's palmar/middle phalanges without mesh penetration.

---

## 5. Honest Comparison Verdicts (3 Iterations)

- **[`compare_front.jpg`](renders/compare_front.jpg) vs `G1-xyCXJSDTTSk-0546.jpg` (Front):**
  - **Matches:** Forearm entry from below, palm-to-palm vertical stance, P2's 4 stacked fingers wrapping across the front of P1's hand, and upright thumb height (`0.95 TL`) match closely in the 50% overlay.
  - **Doesn't match:** In `0546`, the WTWC wooden ring board spaces the two thumbs slightly wider apart (`~3.5 TW`) than our bare-hand clasp (`3.28 TW` bases, tips slightly closer at `x = ±0.014 m`), and the ring prop itself is omitted in the bare-hand blockout.

- **[`compare_side.jpg`](renders/compare_side.jpg) vs `G1-xyCXJSDTTSk-0002.jpg` (Side):**
  - **Matches:** The `~50°` forearm-to-table V-angle, `22°` ulnar wrist deviation, and upright slightly-forward thumb silhouette align cleanly over the players' forearms and clasp in the 50% overlay.
  - **Doesn't match:** Because the blockout models the tighter bare-hand clasp (`wrists ±0.038 m` in `Y`), the forearms overlap slightly more near the wrist silhouette than in the wider WTWC ring bout (`0002`), and the wooden ring hides the finger hook in the reference frame.

- **[`compare_top.jpg`](renders/compare_top.jpg) vs `G1-xyCXJSDTTSk-0404.jpg` (Top):**
  - **Registration error:** **`47.4 px` RMS** on `640×480` panel (**`7.4%`** of frame width; `p2_mcp 7.5 px`, `p1_wrist 18.9 px`, `p1_mcp 40.7 px`, `p1_tip 45.4 px`, `p2_wrist 84.1 px`).
  - **Matches:** Above-front `~55°` elevation (`match_top` rotated to near-`0°` azimuth, `-9°` roll) aligns the near (`P1`) forearm entering from the bottom-right, the far (`P2`) forearm exiting top-left, the stacked front finger wrap, and the diagonal thumb base arrangement (`23.2°` off reach axis, `p2_mcp` within `7.5 px`).
  - **Doesn't match:** In `0404`, the WTWC wooden ring spaces the far wrist (`p2_wrist`, `84.1 px`) slightly further left/wider than the bare-hand clasp (`0.72 TW` palm gap), and the live bout's thumbs lean slightly further toward each other than static `neutral` (`p1_tip 45.4 px`).

- **[`compare_pin.jpg`](renders/compare_pin.jpg) vs `G1-xyCXJSDTTSk-0401.jpg` (Pin from Top):**
  - **Registration error:** **`72.3 px` RMS** on `640×480` panel (**`11.3%`** of frame width; `p1_mcp 31.6 px`, `p1_tip 33.5 px`, `p2_mcp 37.4 px`, `p2_tip 47.4 px`, `p1_wrist 62.3 px`, `p2_wrist 147.4 px`).
  - **Matches:** Uses the same corrected top camera orientation (`-9°` roll, `~55°` elevation) scaled to the `480×360` crop (`71.7 mm` vs `86.0 mm`). Hand A (`P1`, tip height **`0.0340 m` / `0.52 TL`** above fist) visibly crosses diagonally on top of Hand B (`P2`, tip height **`0.0100 m` / `0.15 TL`** above fist) with A's palmar pad resting directly over B's dorsal nail/IP (`p1_tip_to_p2_ip_m = 0.0234 m`) and B's pinned tip clearly visible below.
  - **Doesn't match:** In `0401`, the wooden ring props the far wrist (`p2_wrist`, `147.4 px`) higher/more centrally behind the ring and hides the lower fingers, whereas the bare-hand blockout exposes the clasped fingers; A's `18°` wrist flexion also flares P1's curled index finger slightly outward on the right.
