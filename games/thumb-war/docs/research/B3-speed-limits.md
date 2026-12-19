# B3 · Natural Thumb Speed Limits

**Videos analysed (local files):**
- `sX57NNwIHPo.mp4` — Thumb Wrestling Federation bout (native **29.97 fps**, `33.37 ms/frame`, 320×240; live-action staged combat).
- `P4WPk5mUr8I.mp4` — Live anatomical hand demonstration (native **29.97 fps**, `33.37 ms/frame`, 1920×1080).
- `ZafGjxQxe8I.mp4` — 3D skeletal CMC biomechanics animation (native **30 fps**, `33.33 ms/frame`, 1080×1920).
- `b-05riM9YaI.mp4` — Narrated anatomical slide lecture (native **12 fps**, 900×720) — **no continuous live thumb motion** (static diagrams only; noted as not applicable for speed measurement).

**Measurement method & conventions:**
- Frame-stepped at native fps (`29.97` or `30` fps) using `ffmpeg`-extracted frame grids.
- Timestamps use `mm:ss.ff` (`ff` = 0-indexed frame within the second at native fps).
- **Thumb length (`TL`)** = free exposed thumb length above the MCP/web (`~55–65 mm` adult, per [G1](G1-grip-geometry.md)).
- Linear tip speed (`TL/s`) and angular sweep speed (`deg/s`) are computed as `displacement / duration_s` across the active movement window.

---

## Per-Sample Measurements (Observed)

| # | Video (fps) | Start (`mm:ss.ff`) | End (`mm:ss.ff`) | Frames (Δt) | Disp. (`TL`) | Angle (`deg`) | Speed (`TL/s`) | Speed (`deg/s`) | Context / Tier |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `ZafGjxQxe8I` (30) | `00:00.00` | `00:01.12` | 42 f (`1.40 s`) | ~0.8 TL | ~50° | **0.6** | **36** | 3D anatomical radial abduction (teaching pace) |
| 2 | `ZafGjxQxe8I` (30) | `00:04.09` | `00:05.27` | 48 f (`1.60 s`) | ~0.7 TL | ~40° | **0.4** | **25** | 3D anatomical flexion across palm (teaching pace) |
| 3 | `P4WPk5mUr8I` (29.97) | `00:27.03` | `00:27.15` | 12 f (`0.40 s`) | ~0.7 TL | ~40° | **1.8** | **100** | Live human deliberate palmar abduction (typical demo) |
| 4 | `P4WPk5mUr8I` (29.97) | `00:56.06` | `00:56.24` | 18 f (`0.60 s`) | ~0.9 TL | ~55° | **1.5** | **92** | Live human deliberate flexion across palm (typical demo) |
| 5 | `P4WPk5mUr8I` (29.97) | `01:01.06` | `01:01.18` | 12 f (`0.40 s`) | ~1.0 TL | ~65° | **2.5** | **163** | Live human brisk extension snap-out (fast demo) |
| 6 | `sX57NNwIHPo` (29.97) | `01:06.19` | `01:06.22` | 3 f (`0.100 s`) | ~0.75 TL | ~50° | **7.5** | **500** | Combat lunge (Purple mask, typical fast combat) |
| 7 | `sX57NNwIHPo` (29.97) | `01:06.29` | `01:07.01` | 2 f (`0.067 s`) | ~0.90 TL | ~65° | **13.5** | **975** | Explosive pin slam #1 (Grey/Red mask, **max**) |
| 8 | `sX57NNwIHPo` (29.97) | `01:07.28` | `01:08.00` | 2 f (`0.067 s`) | ~0.90 TL | ~65° | **13.5** | **975** | Explosive pin slam #2 (Grey/Red mask, **max**) |
| 9 | `sX57NNwIHPo` (29.97) | `01:08.18` | `01:08.21` | 3 f (`0.100 s`) | ~0.75 TL | ~55° | **7.5** | **550** | Combat counter-rise/lunge (Purple mask, typical combat) |
| 10 | `sX57NNwIHPo` (29.97) | `01:39.07` | `01:39.10` | 3 f (`0.100 s`) | ~0.80 TL | ~60° | **8.0** | **600** | Combat lunge into pin (Purple mask, typical combat) |

*(Cross-reference from [A1](A1-move-taxonomy.md) in real tournament `xyCXJSDTTSk` at 25 fps: `n=4` lunges took `166–250 ms` across `~0.65–0.75 TL` / `~45–55°`, corresponding to **~3.0–4.5 TL/s** and **~200–330 deg/s**.)*

---

## Typical vs. Max Speed Summary

- **Deliberate / non-combat human movement (`P4WPk5mUr8I`, n=3):**
  - **Typical:** **1.5–2.5 TL/s** (**90–165 deg/s**).
- **Real / staged combat movement (`sX57NNwIHPo` n=5, plus A1 `xyCXJSDTTSk` n=4):**
  - **Typical combat lunge / dodge:** **3.0–8.0 TL/s** (**200–600 deg/s**).
  - **Max explosive snap / pin slam:** **12.0–15.0 TL/s** (**900–1,125 deg/s**, observed in 2-frame `67 ms` slams in `sX57NNwIHPo`).

## Implications for Bible §4.3 & §12.4 Animation

- Bible §4.3's **Jab** (`A=4f = 67 ms`, `0.12–0.22 TL` displacement) moves at **`1.8–3.3 TL/s`** — comfortably inside natural human speed.
- Bible §4.3's **Lunge** (`A=6f = 100 ms`, `0.30–0.48 TL` displacement) moves at **`3.0–4.8 TL/s`** — right in the **typical real-tournament combat band** (`3.0–4.5 TL/s`).
- **Rig / IK velocity cap:** Clamp procedural IK tip speed at **`≤ 14 TL/s`** (and angular joint velocity at **`≤ 1,000 deg/s`**) so snap-ins, pins, and kick-outs feel punchy without breaking anatomical believability.

---

```json
{
  "job": "B3",
  "typical_vs_max": {
    "deliberate_demo_tl_s": [1.5, 2.5],
    "deliberate_demo_deg_s": [90, 165],
    "typical_combat_tl_s": [3.0, 8.0],
    "typical_combat_deg_s": [200, 600],
    "max_explosive_tl_s": [12.0, 15.0],
    "max_explosive_deg_s": [900, 1125],
    "recommended_ik_cap_tl_s": 14.0,
    "recommended_ik_cap_deg_s": 1000
  },
  "samples": [
    { "video": "ZafGjxQxe8I", "fps": 30, "start": "00:00.00", "end": "00:01.12", "duration_ms": 1400, "tl_per_s": 0.6, "deg_per_s": 36, "tier": "anatomical_demo" },
    { "video": "ZafGjxQxe8I", "fps": 30, "start": "00:04.09", "end": "00:05.27", "duration_ms": 1600, "tl_per_s": 0.4, "deg_per_s": 25, "tier": "anatomical_demo" },
    { "video": "P4WPk5mUr8I", "fps": 29.97, "start": "00:27.03", "end": "00:27.15", "duration_ms": 400, "tl_per_s": 1.8, "deg_per_s": 100, "tier": "typical_demo" },
    { "video": "P4WPk5mUr8I", "fps": 29.97, "start": "00:56.06", "end": "00:56.24", "duration_ms": 600, "tl_per_s": 1.5, "deg_per_s": 92, "tier": "typical_demo" },
    { "video": "P4WPk5mUr8I", "fps": 29.97, "start": "01:01.06", "end": "01:01.18", "duration_ms": 400, "tl_per_s": 2.5, "deg_per_s": 163, "tier": "fast_demo" },
    { "video": "sX57NNwIHPo", "fps": 29.97, "start": "01:06.19", "end": "01:06.22", "duration_ms": 100, "tl_per_s": 7.5, "deg_per_s": 500, "tier": "typical_combat" },
    { "video": "sX57NNwIHPo", "fps": 29.97, "start": "01:06.29", "end": "01:07.01", "duration_ms": 67, "tl_per_s": 13.5, "deg_per_s": 975, "tier": "max_explosive" },
    { "video": "sX57NNwIHPo", "fps": 29.97, "start": "01:07.28", "end": "01:08.00", "duration_ms": 67, "tl_per_s": 13.5, "deg_per_s": 975, "tier": "max_explosive" },
    { "video": "sX57NNwIHPo", "fps": 29.97, "start": "01:08.18", "end": "01:08.21", "duration_ms": 100, "tl_per_s": 7.5, "deg_per_s": 550, "tier": "typical_combat" },
    { "video": "sX57NNwIHPo", "fps": 29.97, "start": "01:39.07", "end": "01:39.10", "duration_ms": 100, "tl_per_s": 8.0, "deg_per_s": 600, "tier": "typical_combat" }
  ]
}
```
