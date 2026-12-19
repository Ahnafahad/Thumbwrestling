# G1 · Grip Geometry & Full-Hand Pose Analysis

**Reference videos analysed:**
- `xyCXJSDTTSk.mp4` — World Thumb Wrestling Championships (1920×1080, 25 fps, 07:46). Real human bouts using a miniature wooden ring board over the clasped fists.
- `GQi6caQ9ukI.mp4` — Championships / Inside Edition (1920×1080, 29.97 fps, 01:33). Real human championship bouts with tight close-ups.
- `Y17YCir0Ki8.mp4` — Howcast "How to Win at Thumb Wrestling" (640×480, 30 fps, 01:17). Real human bare-hand demonstration (unobstructed by the WTWC wooden ring).
- `sX57NNwIHPo.mp4` — Thumb Wrestling Federation bout (320×240, 29.97 fps, 03:30). Live-action costumed thumbs; uses staged/three-hand referee setups at several moments (`01:04–01:09`) and bare-finger clasps at `01:39–01:46`, treated as secondary reference.
- `UvLzj6F4c_o.mp4` — "How to Win" 3D CGI animation (1080×1920, 30 fps, 00:33). Treated as conceptual/instructional illustration only, not primary anatomical evidence.

**Measurement conventions:**
- **Thumb width (`TW`)**: width across the distal phalanx / IP joint (`~18–22 mm` adult).
- **Thumb length (`TL`)**: **free (exposed) thumb length** measured from the MCP / radial web exit above the index finger to the tip (`~55–65 mm`, ≈ `2.8–3.2 TW`; full CMC-to-tip is `~4.5–5.2 TW`). Using free `TL` directly describes the visible lever above the fist.
- **Coordinate frame for pose tip offsets (`[x, y, z]`)**: per G1 spec, `x` = forward toward opponent, `y` = lateral (positive = radial/outward or away from center line), `z` = up (away from fist crown).
- **Timestamps**: `mm:ss.ff` where `ff` is the zero-indexed frame within that second at the video's native fps (`25`, `29.97`, or `30` fps).
- **Observation vs. interpretation**: Direct visual observations and pixel-ratio measurements are tagged **(Observed)**; biomechanical/rig inferences and occluded-joint estimates are tagged **(Interpretation)**.

---

## Grip

- **Hands (Observed):** Both players use their **right hand** (`Y17YCir0Ki8` `00:26.06`, `00:30.24`; `xyCXJSDTTSk` `00:02.00`, `04:52.17`, `05:46.17`; `GQi6caQ9ukI` `00:07.08`).
- **Finger hook — two real-world clasp depths (Observed):**
  1. **Bare-hand finger-hook ("monkey grip", `Y17YCir0Ki8` `00:12.20`, `00:30.24`, `00:33.15`):** Neither player's fingers sit wholly "on top" of the other's; the two sets of four fingers curl into opposing J-hooks and lock **PIP-to-PIP / middle-phalanx-to-middle-phalanx**. Because both are right hands facing each other, `p1`'s (near-side) four fingers wrap around the **dorsal/palmar middle phalanges** of `p2`'s curled fingers (`p1` index over `p2` index/middle, `p1` middle over `p2` middle/ring, etc.), while `p2`'s index and middle fingers tuck **higher/inside** under `p1`'s thumb–index web, with `p2`'s curled fingertips resting inside `p1`'s palm / PIP hook.
  2. **WTWC deep palm clasp (`xyCXJSDTTSk` `00:44.00`, `04:52.17`):** With the wooden ring resting across the top of the clasped index fingers, players slide deeper palm-to-palm. `p1`'s four fingers stack vertically below the ring board and wrap across the **dorsal/ulnar edge of `p2`'s hand** (metacarpals 4–5), while `p2`'s four fingers wrap symmetrically around the far/ulnar side of `p1`'s hand.
- **Palm orientation (Observed):** Palms are **nearly vertical (`~80–90°` to the table) and face directly toward each other** (palm-to-palm, neutral mid-pronation, pinky edge down, thumb/radial edge up; `Y17YCir0Ki8` `00:30.24`, `xyCXJSDTTSk` `04:52.17`, `05:46.17`).
- **Wrist & forearm posture (Observed):**
  - Wrist flexion/extension is near **neutral (`0°` to `-5°` slight extension)** in line with the forearm (`xyCXJSDTTSk` `00:02.00`, `01:36.00`, `Y17YCir0Ki8` `00:30.24`; confidence: medium-high).
  - Because the forearm rises diagonally upward while the fist crown/index ridge stays near-horizontal, the wrist holds **`~20–25°` ulnar deviation** (`xyCXJSDTTSk` `00:02.00`, `05:04.00`; ~10–15° when forearms are flatter without a table in `Y17YCir0Ki8` `00:30.24`; confidence: low-medium).
  - Forearm pronation is **`~0–15°` (representative `10°`, mid-position handshake)** (`xyCXJSDTTSk` `04:52.17`, `05:46.17`; confidence: medium).
  - Forearm angle to the table in seated championship bouts is **`~45–55°` (representative `50°`)** (`xyCXJSDTTSk` `00:02.00`, `01:36.00`, `01:48.00`; confidence: high). Without a table (`Y17YCir0Ki8` `00:27.00–00:30.00`), forearms angle only `~15–25°` above horizontal.
- **Elbows & clasp height (Observed):** In table bouts (`xyCXJSDTTSk` `00:02.00`, `01:36.00`, `01:48.00`, `GQi6caQ9ukI` `00:00–00:04`, `00:24–00:26`), **both right elbows rest firmly on the table**, raising the clasped hands **~1 forearm length (`~25–30 cm`)** above the tabletop. Players frequently brace their own right elbow/forearm with their non-wrestling left hand (`xyCXJSDTTSk` `00:02.00`, `01:36.00`). One standing/leaning match (`GQi6caQ9ukI` `00:32–00:38`) shows hovering elbows as an exception.

---

## Bases

- **Distance between thumb bases (Observed):**
  - Measured at the **pivot base (MCP / radial web exit above the index finger)**:
    - **WTWC ring grip (`xyCXJSDTTSk` `05:46.17`, `04:01.08`):** `~3.2–3.6 TW` (`~0.95–1.10 TL`; representative **`3.3 TW` / `1.0 TL`**), enforced slightly wider by the wooden bridge between the ring's two holes.
    - **Bare-hand grip (`Y17YCir0Ki8` `00:30.24`, `00:33.15`):** `~2.5–3.2 TW` (`~0.85–1.05 TL`, depending on clasp depth). (Note: anatomical CMC-to-CMC distance deeper inside the thenar heels is larger, `~2.0–2.3 TL`, `Y17YCir0Ki8` `00:33.15`).
  - Representative value for the JSON (`WTWC + bare` midpoint): **`3.2 TW` (`1.0 TL`)**.
- **Arrangement (Observed):** **Diagonally opposite** (`xyCXJSDTTSk` `04:01.08`, `04:04.17`, `05:46.17`; `Y17YCir0Ki8` `00:33.15`). Because both players use right hands palm-to-palm, each player's thumb sits on their own radial (left-of-palm-center) side—offset along the reach axis *and* laterally by `~15–30°` relative to the body-to-body centerline (made explicit by the two diagonal holes of the WTWC ring at `04:01.08`).

---

## Surface

- **Shape (Observed):**
  - **Bare-hand (`Y17YCir0Ki8` `00:30.24`, `00:33.15`):** A **convex, rounded-oval saddle** formed by the dorsal ridge of both index fingers, 2nd metacarpals, and radial palm edges.
  - **WTWC (`xyCXJSDTTSk` `04:01.08`, `04:04.17`):** Flattened into a **rounded-square / square arena** (`~9–10 cm` per side) by the wooden ring board seated atop the index fingers, bounded by elastic ropes.
- **Size in thumb lengths (Observed):** **`~1.5 TL` (reach axis) × `~1.2 TL` (lateral)** in bare-hand play (`~1.5 × 1.5 TL` inside the WTWC ring board; `xyCXJSDTTSk` `04:01.08`, `05:46.17`).
- **Pin contact point (Observed):** Pins land on the **opponent's dorsal nail / distal phalanx to IP joint** (`Y17YCir0Ki8` `00:32.24`, `xyCXJSDTTSk` `04:01.08`, `GQi6caQ9ukI` `00:08.08`, `01:15.22`). Deep pins press over the **IP joint / distal knuckle** (`xyCXJSDTTSk` `04:55.14`, also explicitly taught in CGI `UvLzj6F4c_o` `00:26.00`), whereas pins catching only the extreme distal tip (`UvLzj6F4c_o` `00:27.00`) are easy to escape.

---

## Neutral pose

### Thumb posture (`neutral_pose_deg`)
- **Posture (Observed, `xyCXJSDTTSk` `05:04.00`, `05:46.17`; `GQi6caQ9ukI` `00:07.08`; `Y17YCir0Ki8` `00:33.15`):** Both thumbs stand nearly upright above the fist/ring, leaning slightly forward (`~10–15°` toward opponent) and slightly inward (`~5–10°` toward center line).
- **Estimated joint angles:**
  - `cmc_flex`: **`10°`** (range `5–15°`; confidence: medium — CMC sits beneath skin/ring board, estimated from 1st metacarpal axis at `xyCXJSDTTSk` `05:04.00`, `Y17YCir0Ki8` `00:33.15`).
  - `cmc_abd`: **`40°`** (range `35–48°`; confidence: medium — palmar/radial separation from index metacarpal at `Y17YCir0Ki8` `00:33.15`, `xyCXJSDTTSk` `05:46.17`).
  - `mcp`: **`15°`** (range `10–20°`; confidence: high — `xyCXJSDTTSk` `05:04.00`, `05:46.17`).
  - `ip`: **`10°`** (range `5–15°`; confidence: high — `xyCXJSDTTSk` `05:46.17`, `Y17YCir0Ki8` `00:33.15`).
- **Tip height above the fist (Observed):** **`0.90 TL`** (range `0.85–0.98 TL`, measured from index dorsal ridge/ring top to thumb tip at `xyCXJSDTTSk` `05:46.17` and `Y17YCir0Ki8` `00:33.15`).

### Non-thumb fingers (`fingers_neutral_deg`, `palm_gap_thumb_widths`)
From the unobstructed bare-hand close-up (`Y17YCir0Ki8` `00:30.24`, `00:33.15`) and the WTWC front clasp (`xyCXJSDTTSk` `04:52.17`, `00:44.00`):
- **Bare-hand finger-hook (`Y17YCir0Ki8` `00:30.24`):**
  - `p1` (near hand): `index` (`MCP 40°, spread 5°, PIP 90°, DIP 55°`), `middle` (`MCP 45°, spread 3°, PIP 95°, DIP 60°`), `ring` (`MCP 50°, spread 3°, PIP 95°, DIP 60°`), `pinky` (`MCP 55°, spread 5°, PIP 90°, DIP 55°`) — confidence: high for `p1` MCP/PIP visible on dorsum (`00:30.24`), medium for `p1` DIP tucked into hook.
  - `p2` (far hand): `index` (`MCP 55°, spread 5°, PIP 95°, DIP 60°` — visible tucked under `p1` thumb web at `00:30.24`, confidence: medium), `middle` (`MCP 55°, spread 3°, PIP 95°, DIP 60°` — PIP/DIP visible, MCP occluded, confidence: medium), `ring` (`MCP 55°, spread 3°, PIP 95°, DIP 60°` — DIP partially visible, MCP occluded, confidence: low), `pinky` (`not observable` directly; inferred symmetric `MCP 60°, spread 5°, PIP 90°, DIP 55°` from `p1`, confidence: low).
  - **Palm gap:** **`~1.0 TW`** (`0.8–1.2 TW`) in bare-hand finger-hook (`Y17YCir0Ki8` `00:30.24`), tightening to **`~0.2 TW`** (`0.1–0.3 TW`) in deep WTWC palm clasp (`xyCXJSDTTSk` `04:52.17`).
- **Change during pins/lunges (Observed):** Fingers **do not release or re-hook**, but **clench tighter (`+5–15°` PIP/DIP flexion, whitening knuckles)** during hard lunges, pins, and kick-outs (`xyCXJSDTTSk` `04:52.17` vs `04:57.00`; `00:44.00`). In WTWC, the ring board flattens the index MCP slightly (`~30–40°` max) compared to bare-hand play.

---

## Key poses

All angles in degrees; offsets `[x, y, z]` in free thumb lengths (`TL`) from neutral (`x` = toward opponent, `y` = lateral, `z` = up).

| Pose | Source TS | `cmc_flex` | `cmc_abd` | `mcp` | `ip` | Tip offset `[x, y, z]` (`TL`) | Confidence | Notes (Observed vs. Interpretation) |
|---|---|---:|---:|---:|---:|---|---|---|
| **neutral** | `xyCXJSDTTSk` `05:46.17`, `05:04.00`; `Y17YCir0Ki8` `00:33.15` | 10 | 40 | 15 | 10 | `[0.00, 0.00, 0.00]` | high | Upright ready stance, slight forward lean (`z ≈ 0.90 TL` above fist). |
| **windup** | `Y17YCir0Ki8` `00:30.00`; `xyCXJSDTTSk` `04:50.06` | -15 | 50 | 5 | 0 | `[-0.35, 0.05, 0.15]` | medium | Observed pulling thumb back/up to cock before snapping down (`Y17YCir0Ki8` `00:30.00`). |
| **lunge** | `xyCXJSDTTSk` `03:34.00`; `GQi6caQ9ukI` `01:14.22` | 35 | 35 | 30 | 15 | `[0.65, 0.05, -0.35]` | high | Observed full forward reach across center line toward opponent's thumb. |
| **side_dodge** | `xyCXJSDTTSk` `03:59.08`, `04:53.08` | 5 | 55 | 20 | 15 | `[-0.10, 0.45, -0.10]` | high | Observed swinging laterally out of center (`cmc_abd` outward `~55°` or inward `~20°`). |
| **duck_tuck** | `Y17YCir0Ki8` `00:30.22`; `xyCXJSDTTSk` `04:52.00` | 40 | 20 | 50 | 65 | `[0.15, -0.15, -0.65]` | high | Observed folding tightly down against own index MCP / palm (`z ≈ 0.25 TL` above fist). |
| **feint** | `xyCXJSDTTSk` `04:49.19`; `Y17YCir0Ki8` `00:53.00` | 22 | 42 | 20 | 12 | `[0.25, 0.15, -0.10]` | medium | Observed quick partial forward-lateral twitch stopping short of commitment. |
| **pin_pinning** | `Y17YCir0Ki8` `00:32.24`; `xyCXJSDTTSk` `04:01.08`, `05:08.13` | 38 | 30 | 35 | 20 | `[0.70, 0.00, -0.60]` | high | Attacking thumb presses palmar IP/distal pad onto opponent's dorsal nail/IP. |
| **pin_pinned** | `Y17YCir0Ki8` `00:32.24`; `xyCXJSDTTSk` `04:01.08`; `GQi6caQ9ukI` `00:08.08` | 25 | 20 | 15 | 10 | `[0.20, 0.00, -0.75]` | low-med | Forced low onto fist/ring floor (`z ≈ 0.15 TL`); base partially occluded under attacker. |
| **kickout_escape** | `xyCXJSDTTSk` `04:57.00`, `04:01.17`; `GQi6caQ9ukI` `00:52.03` | 0 | 55 | 25 | 35 | `[-0.20, 0.35, -0.25]` | low-med | Drives laterally/back out from under pinning pad, paired with 15–40° clasp twist. |

---

## Wrist & clasp motion

- **Do wrists twist or does the clasp tilt/slide? (Observed: YES, significantly during pins and escapes.)**
  - During **neutral hovering, feints, and light jabs**, wrists and clasp stay nearly still (`<5°` sway; `xyCXJSDTTSk` `04:48.19–04:51.00`, `05:40–05:56`).
  - During **hard lunges, pins, and especially kick-outs/escapes**, both wrists roll in pronation/supination (**`15–40°`**) and flex/deviate (**`10–20°`**), tilting the entire clasped-fist/ring assembly up to **`~30–45°`** (`xyCXJSDTTSk` `04:57.00`, `03:30.08`, `04:01.17`; `GQi6caQ9ukI` `00:49.15–00:52.03`, `01:14.22`).
  - **Clasp integrity (Observed):** Because the fingers remain locked and elbows are planted on the table, **the two thumb bases do not slide independently apart** (`±0.05–0.10 TL` skin compliance only). Instead, **the entire coupled clasp rotates/tilts as one rigid-ish assembly** (`~1–3 cm` translation, `15–40°` roll/pitch).

---

## Reach

Furthest tip travel from neutral (`[0, 0, 0]`) in free thumb lengths (`TL`), observed across `xyCXJSDTTSk`, `GQi6caQ9ukI`, and `Y17YCir0Ki8`:
- **Forward:** **`0.75 TL`** (range `0.70–0.85 TL`; `xyCXJSDTTSk` `03:34.00`, `04:01.08`, `GQi6caQ9ukI` `01:14.22`). Reaches across the `~1.0 TL` base gap onto the opponent's nail/IP.
- **Back:** **`0.40 TL`** (range `0.35–0.45 TL`; `Y17YCir0Ki8` `00:30.00`). Limited by CMC extension.
- **Lateral:** **`0.50 TL`** (range `0.45–0.60 TL`; `xyCXJSDTTSk` `03:59.08`, `04:53.08`).
- **Up:** **`0.20 TL`** above neutral (range `0.15–0.25 TL`; `Y17YCir0Ki8` `00:30.00`), since neutral is already `~0.90 TL` high. (Downward drop from neutral reaches `~0.75 TL` when pinned flat or `~0.65 TL` in a deep tuck).

---

## Implications for §4.2 and §12.4

1. **Fix base spacing in §4.2 (critical):** Current §4.2 places P1/P2 bases at `y = -1000` and `y = +1000` (`2000` units apart) with `REACH = 850`—which mathematically prevents the two thumbs from ever touching (`-1000 + 850 = -150` vs `+1000 - 850 = +150`). G1 shows bases are only **`~1.0 TL` apart** (`~3.2 TW`), so with `REACH ≈ 0.85 TL` (`850` units if `1 TL = 1000`), bases should sit around **`y ≈ ±480` (`~960` units apart)**, NOT `±1000`.
2. **Fix base arrangement in §4.2 (diagonal, not `x = 0`):** Because both hands are right hands, bases are **diagonally opposite** (`~15–30°` off the reach axis, e.g., P1 at `(-180, -480)` and P2 at `(+180, +480)`), giving a natural lateral offset in neutral.
3. **Asymmetric reach & pin target in §4.2:** Replace the symmetric base-centered `REACH` disc with an offset/clipped oval (`+0.75 TL` forward, `-0.40 TL` back, `±0.50 TL` lateral from neutral) and check pin contact against a **short distal segment (IP-to-tip)** rather than a single tip point, matching real pins landing on the opponent's nail/IP (`Y17YCir0Ki8` `00:32.24`, `xyCXJSDTTSk` `04:01.08`).
4. **Sim bases fixed in clasp space; renderer tilts clasp:** Do **not** let P1 and P2 bases slide independently in sim; keep bases fixed in clasp-local space and drive **whole-clasp roll/pitch (`15–40°`)** in the §12.4 presentation layer during lunges, pins, and kick-outs.
5. **Rig contract (§12.4) validation:** Existing §12.4 thumb joint limits (`CMC flex -20…+45, abd 0…+60; MCP flex 0…+55; IP flex 0…+80, hyperext 0…+20`) accommodate **every observed G1 key pose**. `grip_idle` must use two **right hands** palm-to-palm (`pronation 10°`, `forearm_to_table 50°`, `ulnar deviation 22°`), with four fingers in the symmetric J-hook (`palm_gap ≈ 1.0 TW`, or `0.2–0.5 TW` for tighter tournament clasp) and `grip_tense` adding `+5–15°` PIP/DIP squeeze. Note axis convention: §4.2 uses `x = lateral, y = reach`, whereas G1 poses here use `x = forward, y = lateral, z = up` — convert `[x, y, z]` accordingly when feeding §4.2/§12.4 IK.

---

## Not observable

- **`p2` pinky MCP, PIP, DIP flexion & spread:** Occluded behind `p1`'s hand/cuff/ring in all close-ups (`Y17YCir0Ki8` `00:30.24`, `xyCXJSDTTSk` `04:52.17`).
- **`p2` index/middle/ring MCP flexion & spread:** Occluded by `p1`'s palm, `p2`'s sleeve cuff (`Y17YCir0Ki8` `00:30.24`), or the wooden ring (`xyCXJSDTTSk` `04:52.17`).
- **`p1` exact fingertip resting positions inside `p2`'s palm/hook:** Hidden inside the clenched clasp (`Y17YCir0Ki8` `00:30.24`, `xyCXJSDTTSk` `04:52.17`).
- **True anatomical CMC joint bone angles:** The 1st CMC sits beneath the thenar eminence and ring board; CMC angles are externally estimated from the 1st metacarpal/web silhouette (`medium` confidence).
- **Intra-clasp MCP abduction/spread (`0–5°`):** Cannot be resolved directly when fingers are pressed side-by-side inside the grip.
- **Exact wrist radioulnar deviation on sleeved/far hands:** Obscured by cuff (`Y17YCir0Ki8` `00:30.24`) or clasp foreground (`xyCXJSDTTSk` `05:04.00`).

---

## Stills

1. `xyCXJSDTTSk` `00:02.00` (25 fps) — **side (wide)** — Seated table setup: right-to-right grip, both elbows resting on table, forearms at `~50°` to table, clasp ~1 forearm length above tabletop, left hands bracing forearms.
2. `Y17YCir0Ki8` `00:30.24` (30 fps) — **side/3-quarter (bare-hand)** — Unobstructed finger-hook grip: palm-to-palm orientation, all four `p1` fingers' MCP/PIP/DIP flexion, `p2` index/middle tucked under `p1` thumb web, `~1.0 TW` palm gap.
3. `xyCXJSDTTSk` `04:52.17` (25 fps) — **front-3/4** — Deep WTWC clasp and vertical stack of `p1` index–pinky fingers wrapping `p2`'s dorsal/ulnar hand edge below the ring board (`~0.2 TW` palm gap).
4. `xyCXJSDTTSk` `05:46.17` (25 fps) — **front** — Neutral upright thumb posture (`tip_height ≈ 0.90 TL`), base separation (`~3.2–3.3 TW` / `~0.95–1.0 TL`), neutral wrist flexion and mid-pronation.
5. `xyCXJSDTTSk` `04:04.17` (25 fps) — **top** — Diagonal/opposite thumb-base arrangement and fighting surface footprint (`~1.5 × 1.2–1.5 TL`) above the clasped index fingers.
6. `Y17YCir0Ki8` `00:30.00` (30 fps) — **side (bare-hand)** — **Wind-up** pose: `p1` thumb extended backward/upward (`cmc_flex ≈ -15°`, `cmc_abd ≈ 50°`, `mcp ≈ 5°`, `ip ≈ 0°`).
7. `xyCXJSDTTSk` `03:34.00` (25 fps) — **side** — **Lunge** pose: attacking thumb fully extended forward/across (`cmc_flex ≈ 35°`, `mcp ≈ 30°`, `ip ≈ 15°`, `+0.65 TL` forward).
8. `xyCXJSDTTSk` `03:59.08` (25 fps) — **top** — **Side dodge** pose: both thumbs swinging laterally out of the center reach axis (`y ≈ ±0.45 TL`).
9. `Y17YCir0Ki8` `00:30.22` (30 fps) — **side (bare-hand)** — **Duck/tuck** pose: thumb folded sharply low against index MCP/radial palm (`cmc_flex ≈ 40°`, `mcp ≈ 50°`, `ip ≈ 65°`, `z ≈ -0.65 TL`).
10. `xyCXJSDTTSk` `04:01.08` (25 fps) — **top** — **Pin** pose (pinning + pinned thumb): attacker's palmar IP/distal pad pressing onto defender's dorsal nail/distal phalanx-to-IP junction.

---

```json
{
  "job": "G1",
  "grip": {
    "hands": "right-to-right",
    "finger_hook": "symmetric J-hook PIP-to-PIP in bare-hand play (Y17YCir0Ki8 00:30.24), or deep palm clasp wrapping opponent's dorsal/ulnar metacarpals in WTWC ring play (xyCXJSDTTSk 04:52.17); neither hand is purely on top—p2 index/middle tuck higher under p1 thumb web while p1 fingers wrap outside p2 middle phalanges",
    "palm_orientation": "vertical palm-to-palm facing each other (80-90 deg to table, neutral mid-pronation)",
    "wrist_deg": 22,
    "elbows": "both right elbows planted on table in championship bouts (xyCXJSDTTSk 00:02.00, 01:36.00); floating in lap when no table is present (Y17YCir0Ki8 00:27.00)",
    "stills": [
      "xyCXJSDTTSk 00:02.00 side-wide",
      "Y17YCir0Ki8 00:30.24 side-bare",
      "xyCXJSDTTSk 04:52.17 front-3/4",
      "xyCXJSDTTSk 05:46.17 front",
      "xyCXJSDTTSk 04:04.17 top",
      "Y17YCir0Ki8 00:30.00 side-windup",
      "xyCXJSDTTSk 03:34.00 side-lunge",
      "xyCXJSDTTSk 03:59.08 top-dodge",
      "Y17YCir0Ki8 00:30.22 side-tuck",
      "xyCXJSDTTSk 04:01.08 top-pin"
    ],
    "confidence": "high",
    "source_ts": "xyCXJSDTTSk 00:02.00, 04:52.17, 05:46.17; Y17YCir0Ki8 00:30.24"
  },
  "bases": {
    "distance_thumb_widths": 3.2,
    "distance_thumb_lengths": 1.0,
    "arrangement": "diagonal-opposite (offset ~15-30 deg off center reach axis due to right-to-right palm-to-palm grip)",
    "confidence": "high",
    "source_ts": "xyCXJSDTTSk 04:01.08, 05:46.17; Y17YCir0Ki8 00:33.15"
  },
  "surface": {
    "shape": "convex rounded-oval saddle over clasped index fingers (flattened to rounded-square ~9-10 cm arena inside WTWC ring board)",
    "size_thumb_lengths": [1.5, 1.2],
    "pin_contact_point": "opponent's dorsal nail / distal phalanx to IP joint",
    "confidence": "high",
    "source_ts": "xyCXJSDTTSk 04:01.08, 04:04.17; Y17YCir0Ki8 00:32.24; GQi6caQ9ukI 00:08.08"
  },
  "neutral_pose_deg": {
    "cmc_flex": 10,
    "cmc_abd": 40,
    "mcp": 15,
    "ip": 10,
    "tip_height_thumb_lengths": 0.9,
    "confidence": "medium",
    "source_ts": "xyCXJSDTTSk 05:04.00, 05:46.17; Y17YCir0Ki8 00:33.15"
  },
  "fingers_neutral_deg": [
    {
      "hand": "p1",
      "finger": "index",
      "mcp_flex": 40,
      "mcp_spread": 5,
      "pip": 90,
      "dip": 55,
      "hooks_over": "p2 index/middle middle phalanges",
      "tip_rests_on": "p2 curled finger crease / radial palm (dorsal/ulnar metacarpals in WTWC deep clasp)",
      "confidence": "high",
      "source_ts": "Y17YCir0Ki8 00:30.24; xyCXJSDTTSk 04:52.17"
    },
    {
      "hand": "p1",
      "finger": "middle",
      "mcp_flex": 45,
      "mcp_spread": 3,
      "pip": 95,
      "dip": 60,
      "hooks_over": "p2 middle/ring middle phalanges",
      "tip_rests_on": "p2 curled finger crease / palm (dorsal/ulnar metacarpals in WTWC)",
      "confidence": "high",
      "source_ts": "Y17YCir0Ki8 00:30.24; xyCXJSDTTSk 04:52.17"
    },
    {
      "hand": "p1",
      "finger": "ring",
      "mcp_flex": 50,
      "mcp_spread": 3,
      "pip": 95,
      "dip": 60,
      "hooks_over": "p2 ring/pinky middle phalanges",
      "tip_rests_on": "p2 curled finger crease / palm (ulnar hand edge in WTWC)",
      "confidence": "high",
      "source_ts": "Y17YCir0Ki8 00:30.24; xyCXJSDTTSk 04:52.17"
    },
    {
      "hand": "p1",
      "finger": "pinky",
      "mcp_flex": 55,
      "mcp_spread": 5,
      "pip": 90,
      "dip": 55,
      "hooks_over": "p2 pinky middle phalanx / ulnar palm edge",
      "tip_rests_on": "p2 ulnar palm edge / hypothenar",
      "confidence": "medium",
      "source_ts": "Y17YCir0Ki8 00:30.24; xyCXJSDTTSk 04:52.17"
    },
    {
      "hand": "p2",
      "finger": "index",
      "mcp_flex": 55,
      "mcp_spread": 5,
      "pip": 95,
      "dip": 60,
      "hooks_over": "inside p1 thumb-index web / index hook",
      "tip_rests_on": "p1 radial palm / index MCP-PIP crease",
      "confidence": "medium",
      "source_ts": "Y17YCir0Ki8 00:30.24"
    },
    {
      "hand": "p2",
      "finger": "middle",
      "mcp_flex": 55,
      "mcp_spread": 3,
      "pip": 95,
      "dip": 60,
      "hooks_over": "inside p1 index/middle hook",
      "tip_rests_on": "p1 palm / middle PIP crease",
      "confidence": "medium",
      "source_ts": "Y17YCir0Ki8 00:30.24"
    },
    {
      "hand": "p2",
      "finger": "ring",
      "mcp_flex": 55,
      "mcp_spread": 3,
      "pip": 95,
      "dip": 60,
      "hooks_over": "inside p1 middle/ring hook",
      "tip_rests_on": "p1 palm / ring PIP crease (MCP not observable; inferred symmetric)",
      "confidence": "low",
      "source_ts": "Y17YCir0Ki8 00:30.24"
    },
    {
      "hand": "p2",
      "finger": "pinky",
      "mcp_flex": 60,
      "mcp_spread": 5,
      "pip": 90,
      "dip": 55,
      "hooks_over": "inside p1 ring/pinky hook",
      "tip_rests_on": "p1 ulnar palm (not observable; inferred symmetric from p1)",
      "confidence": "low",
      "source_ts": "Y17YCir0Ki8 00:30.24 (occluded)"
    }
  ],
  "wrist_deg": {
    "flex": -3,
    "deviation": 22,
    "pronation": 10,
    "forearm_to_table": 50,
    "confidence": "medium",
    "source_ts": "xyCXJSDTTSk 00:02.00, 01:36.00, 05:04.00"
  },
  "palm_gap_thumb_widths": 1.0,
  "poses": [
    {
      "name": "neutral",
      "timestamp": "xyCXJSDTTSk 05:46.17",
      "cmc_flex": 10,
      "cmc_abd": 40,
      "mcp": 15,
      "ip": 10,
      "tip_offset_thumb_lengths": [0.0, 0.0, 0.0],
      "confidence": "high",
      "source_ts": "xyCXJSDTTSk 05:46.17, 05:04.00; Y17YCir0Ki8 00:33.15"
    },
    {
      "name": "windup",
      "timestamp": "Y17YCir0Ki8 00:30.00",
      "cmc_flex": -15,
      "cmc_abd": 50,
      "mcp": 5,
      "ip": 0,
      "tip_offset_thumb_lengths": [-0.35, 0.05, 0.15],
      "confidence": "medium",
      "source_ts": "Y17YCir0Ki8 00:30.00; xyCXJSDTTSk 04:50.06"
    },
    {
      "name": "lunge",
      "timestamp": "xyCXJSDTTSk 03:34.00",
      "cmc_flex": 35,
      "cmc_abd": 35,
      "mcp": 30,
      "ip": 15,
      "tip_offset_thumb_lengths": [0.65, 0.05, -0.35],
      "confidence": "high",
      "source_ts": "xyCXJSDTTSk 03:34.00; GQi6caQ9ukI 01:14.22"
    },
    {
      "name": "side_dodge",
      "timestamp": "xyCXJSDTTSk 03:59.08",
      "cmc_flex": 5,
      "cmc_abd": 55,
      "mcp": 20,
      "ip": 15,
      "tip_offset_thumb_lengths": [-0.1, 0.45, -0.1],
      "confidence": "high",
      "source_ts": "xyCXJSDTTSk 03:59.08, 04:53.08"
    },
    {
      "name": "duck_tuck",
      "timestamp": "Y17YCir0Ki8 00:30.22",
      "cmc_flex": 40,
      "cmc_abd": 20,
      "mcp": 50,
      "ip": 65,
      "tip_offset_thumb_lengths": [0.15, -0.15, -0.65],
      "confidence": "high",
      "source_ts": "Y17YCir0Ki8 00:30.22; xyCXJSDTTSk 04:52.00"
    },
    {
      "name": "feint",
      "timestamp": "xyCXJSDTTSk 04:49.19",
      "cmc_flex": 22,
      "cmc_abd": 42,
      "mcp": 20,
      "ip": 12,
      "tip_offset_thumb_lengths": [0.25, 0.15, -0.1],
      "confidence": "medium",
      "source_ts": "xyCXJSDTTSk 04:49.19; Y17YCir0Ki8 00:53.00"
    },
    {
      "name": "pin_pinning",
      "timestamp": "xyCXJSDTTSk 04:01.08",
      "cmc_flex": 38,
      "cmc_abd": 30,
      "mcp": 35,
      "ip": 20,
      "tip_offset_thumb_lengths": [0.7, 0.0, -0.6],
      "confidence": "high",
      "source_ts": "xyCXJSDTTSk 04:01.08, 05:08.13; Y17YCir0Ki8 00:32.24"
    },
    {
      "name": "pin_pinned",
      "timestamp": "xyCXJSDTTSk 04:01.08",
      "cmc_flex": 25,
      "cmc_abd": 20,
      "mcp": 15,
      "ip": 10,
      "tip_offset_thumb_lengths": [0.2, 0.0, -0.75],
      "confidence": "low",
      "source_ts": "xyCXJSDTTSk 04:01.08; Y17YCir0Ki8 00:32.24; GQi6caQ9ukI 00:08.08"
    },
    {
      "name": "kickout_escape",
      "timestamp": "xyCXJSDTTSk 04:57.00",
      "cmc_flex": 0,
      "cmc_abd": 55,
      "mcp": 25,
      "ip": 35,
      "tip_offset_thumb_lengths": [-0.2, 0.35, -0.25],
      "confidence": "low",
      "source_ts": "xyCXJSDTTSk 04:57.00, 04:01.17; GQi6caQ9ukI 00:52.03"
    }
  ],
  "wrist_and_clasp_motion": "Steady (<5 deg sway) during neutral hovering and feints; during hard lunges, pins, and kick-out escapes, wrists roll 15-40 deg and flex/deviate 10-20 deg, tilting/twisting the coupled clasp up to 30-45 deg (xyCXJSDTTSk 04:57.00, GQi6caQ9ukI 00:52.03) without relative sliding between the two thumb bases",
  "reach_thumb_lengths": {
    "forward": 0.75,
    "back": 0.4,
    "lateral": 0.5,
    "up": 0.2,
    "confidence": "high",
    "source_ts": "xyCXJSDTTSk 03:34.00, 03:59.08, 04:01.08; Y17YCir0Ki8 00:30.00"
  }
}
```
