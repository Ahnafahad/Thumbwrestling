# A3 · Broadcast Readability

**Videos analysed (local files):**
- `xyCXJSDTTSk.mp4` — World Thumb Wrestling Championships (native **25 fps**, 1920×1080, 07:46; real tournament bouts with wooden ring board).
- `sX57NNwIHPo.mp4` — Thumb Wrestling Federation: Vinnie Victory vs. Big Time (native **29.97 fps**, 320×240, 03:30; staged/choreographed live-action wrestling).

**Measurement method:** Contact sheets extracted across full durations (`0.25 fps` for `xyCXJSDTTSk`, `0.33 fps` for `sX57NNwIHPo`) plus targeted full-resolution frame checks (`xyCXJSDTTSk` `03:59`, `04:52`, `05:28`, `05:46`) to verify occlusion, ring-wall interference, and depth ambiguity.

---

## Camera Angle Rankings (Best to Worst for Gameplay Readability)

### 1. High-Angle / Angled Overhead (~50–65° pitch) — **Readability: 5/5**
- **Observed timestamps:** `xyCXJSDTTSk` `03:48–04:08` (e.g. `03:52`, `03:59`, `04:01.08`, `04:04`).
- **What reads well (Observed):**
  - **Lateral dodges, feints, circling, and diagonal base spacing** are completely unambiguous.
  - **Ring walls/ropes never occlude the thumbs** or the fighting surface.
  - **Pin contact** (which thumb is on top, and whether the pinner's pad covers the nail/IP vs. extreme tip) is unmistakable (`xyCXJSDTTSk` `04:01.08`). Note that in [A1](A1-move-taxonomy.md), `03:57–04:06` was the *only* real-tournament segment clear enough for frame-by-frame lunge/dodge timing.
- **What is ambiguous (Observed):**
  - At steeper overhead angles (>75°), **pure vertical height (`h`)** before contact (hovering vs. tucked low) compresses along the camera axis; keeping pitch around **50–55°** (rather than 90° flat) and rendering a **contact shadow disc** (§6.3) resolves height.

### 2. Over-the-Knuckle / Over-the-Shoulder 3/4 (~20–40° off-axis, ~20–35° pitch) — **Readability: 4/5**
- **Observed timestamps:** `xyCXJSDTTSk` `02:04–02:20`, `03:00–03:28`, `04:48–05:12` (`04:52`), `05:44–06:16` (`05:46`), `06:48–07:20`; `sX57NNwIHPo` `02:39–02:45` (`02:41`).
- **What reads well (Observed):**
  - **Both forward-back reach AND lateral movement** read simultaneously when offset ~25–35° from the center axis (`xyCXJSDTTSk` `04:52`).
  - Mirrors the player's own real-world perspective (Camera A in bible §6.1), making **swipe up = toward opponent** intuitive.
- **What is ambiguous (Observed):**
  - At shallow pitch (<20°, e.g. `xyCXJSDTTSk` `05:46`), the **near-side thumb or ring rim** occludes the far thumb when it tucks low, and tip-to-tip depth distance along the line of sight can look closer than it is. Raising pitch toward **~45–50°** (bible §6.1 Camera A) eliminates this occlusion.

### 3. Tight Side Profile (2.5D, ~0–15° off pure side) — **Readability: 3/5**
- **Observed timestamps:** `sX57NNwIHPo` `00:57–01:15`, `01:36–01:48`; `xyCXJSDTTSk` `03:32–03:40`.
- **What reads well (Observed):**
  - **Forward/backward reach (`Jab`, `Lunge`, `Retreat`)**, **vertical height (`h`)**, **tucks**, and **pins** read instantaneously like a 2.5D fighting game (`sX57NNwIHPo` `01:07–01:09`).
- **What is ambiguous (Observed):**
  - **Lateral movement (`Step`, `Flank`, `Side dodge`)** is foreshortened along the camera's depth axis and becomes nearly unreadable; when both thumbs align laterally, the near thumb occludes the far thumb. In `xyCXJSDTTSk` (`03:32–03:40`), wooden ring walls also block low tucks from pure side angles.

### 4. Wide Side / Table Profile — **Readability: 2/5**
- **Observed timestamps:** `xyCXJSDTTSk` `00:00–00:16`, `01:36–02:04`, `05:24–05:32` (`05:28`), `06:20–06:36`.
- **What reads well (Observed):**
  - Player expressions, elbow-on-table posture, and whole-clasp tilt during big moments.
- **What is ambiguous (Observed):**
  - Thumbs occupy <5% of frame height; ring board and ropes slice across the thumbs (`05:28`); lateral motion and exact pin contact are unreadable. Good for **pre-bout/victory cutaways**, not gameplay.

### 5. End-On / Crowd Wide — **Readability: 1/5**
- **Observed timestamps:** `xyCXJSDTTSk` `04:12`, `04:36–04:40`, `06:40`.
- **What reads well:** Crowd energy and referee calls.
- **What is ambiguous:** Players' bodies, heads, or ring posts block the thumbs entirely.

---

## Implications for Bible §6.1 (Decision D1: Camera A & B)

- **Camera A (Over-the-Knuckle, ~50° pitch):** Directly validated as the **highest-readability gameplay angle (4.5–5/5)**. Keeping pitch at **~50°** (rather than shallow 15–25° broadcast OTS) prevents the near thumb from occluding a tucked far thumb while preserving lateral `Step`/`Flank` readability.
- **Camera B (Side Profile 2.5D, default in §6.1):** Confirmed strong for **height, Lunge/Tuck contrast, and fighting-game immediacy (3/5)**, but **lateral flanks (`Step`, `Flank`) are foreshortened**. To keep Camera B competitive with Camera A, presentation must pair it with:
  1. A **contact shadow disc** (§6.3) on the fist/ring surface so lateral `x` offset remains visible, and
  2. A slight **~10–15° elevated 3/4 bias** (rather than 0° dead-level orthographic side) plus lower/translucent ring ropes so the far thumb isn't hidden behind the near thumb or ring rim.

---

```json
{
  "job": "A3",
  "angles": [
    {
      "name": "High-angle / angled overhead (~50-65 deg pitch)",
      "readability_1to5": 5,
      "what_reads_well": "Lateral dodges, feints, circling, diagonal base spacing, unobstructed pin contact (nail/IP)",
      "what_is_ambiguous": "Pure vertical height (h) compresses if pitch exceeds ~75 deg without contact shadows",
      "timestamps": ["xyCXJSDTTSk 03:48-04:08", "xyCXJSDTTSk 03:59", "xyCXJSDTTSk 04:01.08"]
    },
    {
      "name": "Over-the-knuckle / over-the-shoulder 3/4 (~20-40 deg off-axis)",
      "readability_1to5": 4,
      "what_reads_well": "Simultaneous forward-back reach and lateral motion; natural player-perspective orientation",
      "what_is_ambiguous": "At shallow pitch (<20 deg), near thumb/ring rim occludes tucked far thumb and compresses depth",
      "timestamps": ["xyCXJSDTTSk 04:48-05:12", "xyCXJSDTTSk 05:46", "xyCXJSDTTSk 06:48-07:20", "sX57NNwIHPo 02:41"]
    },
    {
      "name": "Tight side profile (2.5D, ~0-15 deg off pure side)",
      "readability_1to5": 3,
      "what_reads_well": "Forward/back reach (Lunge, Retreat), vertical height (h), tucks, and pin slams",
      "what_is_ambiguous": "Lateral flanks/dodges foreshorten along depth axis; near thumb or ring wall occludes far thumb",
      "timestamps": ["sX57NNwIHPo 00:57-01:15", "sX57NNwIHPo 01:36-01:48", "xyCXJSDTTSk 03:32-03:40"]
    },
    {
      "name": "Wide side / table profile",
      "readability_1to5": 2,
      "what_reads_well": "Player reactions, elbow-on-table posture, whole-clasp tilt",
      "what_is_ambiguous": "Thumbs too small; ring board/ropes obscure contact; lateral motion unreadable",
      "timestamps": ["xyCXJSDTTSk 00:00-00:16", "xyCXJSDTTSk 05:28", "xyCXJSDTTSk 06:20-06:36"]
    },
    {
      "name": "End-on / wide crowd",
      "readability_1to5": 1,
      "what_reads_well": "Crowd energy and referee reactions",
      "what_is_ambiguous": "Players' bodies/heads block the thumbs",
      "timestamps": ["xyCXJSDTTSk 04:12", "xyCXJSDTTSk 04:36-04:40", "xyCXJSDTTSk 06:40"]
    }
  ]
}
```
