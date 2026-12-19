# C1 · Pin & Kick-out Minigame Mechanics

**Reference videos:**
- `DMaOtKrPbAA.mp4` — 3840×2160, **59.94 fps** (`60000/1001`, 16.683 ms/frame), 16:27.38
- `LMmyEuaNbMA.mp4` — 1920×1080, **29.97 fps** (`30000/1001`, 33.367 ms/frame), 09:01.14

**Measurement method:** Audio tracks were extracted to locate relevant sections; 1 fps timestamped overview grids were used to identify every pinfall and reversal event; native-fps frames were then extracted and stepped frame-by-frame (`59.94 fps` and `29.97 fps`) with pixel-level bounding of the kick-out bar (`800 px` cursor travel in 4K) and visual inspection of reversal prompt state transitions.

---

## 1. Pin Kick-out Mechanics & Scaling

### OBSERVED
- **Two kick-out minigame modes** (`DMaOtKrPbAA.mp4` `09:30–09:39`, `10:06–10:14`):
  1. **Timed Pin (default, `09:20–09:56`):** A horizontal bar appears near the lower-right of the mat with a colored target zone and a vertical white cursor sweeping left-to-right and back.
     - **Input:** Flick **Right Stick Up** (`R↑` icon above the meter; `09:52` also displays `R↑ OR A` / `R↑ OR X`).
     - **Dynamic zone feedback:** The target zone is **red** while the cursor is outside it and flips to **green** when the cursor enters it (`09:52`, `09:27`, `09:41`).
  2. **Rapid Pin (`09:57–10:18`):** A circular ring centered over the pinned defender (`10:01`, `10:16–10:18`).
     - **Input:** Rapidly tap the prompted face button (`A` / `X`), or hold it if *Allow Held Input for Mini Games* is enabled (`10:08–10:18`), filling the ring before the 3-count finishes.
- **Timed Pin frame-stepped measurements (`DMaOtKrPbAA.mp4`, 59.94 fps, `n=5`):**

| Sample | Meter visible (`mm:ss.ff`) | Zone width (`px` / `800 px`) | Zone % | Half-sweep frames (`mm:ss.ff` start → end) | Full sweep period |
|---|---|---|---|---|---|
| `k1` | `09:20.32` → `09:23.30` | `57 / 800` | **7.1%** | 31 f (`09:21.38→09:22.09`), 29 f (`09:22.09→09:22.38`), 30 f (`09:22.38→09:23.08`) | **1001 ms** (60 f) |
| `k2` | `09:26.27` → `09:29.00` | `249 / 800` | **31.1%** | 51 f (`09:27.17→09:28.08`) | **1702 ms** (102 f) |
| `k3` | `09:40.42` → `09:43.00` | `254 / 800` | **31.8%** | 51 f (`09:41.32→09:42.23`) | **1702 ms** (102 f) |
| `k4` | `09:44.34` → `09:46.59` | `189 / 800` | **23.6%** | 44 f (`09:45.18→09:46.02`) | **1468 ms** (88 f) |
| `k5` | `09:51.41` → `09:55.06` | `249 / 800` | **31.1%** | 49 f (`09:52.31→09:53.20`), 50 f (`09:53.20→09:54.10`) | **1652 ms** (99 f) |

- **Summary ranges (`n=5`):**
  - Target zone size: **7.1–31.8%** of bar width.
  - Full sweep period (one complete back-and-forth cycle): **1001–1702 ms** (60–102 frames at 59.94 fps).
  - Exact numeric health/stamina values during `k1–k5` are **not observable** because the controller overlay covers the bottom HUD in `DMaOtKrPbAA.mp4`.

### INTERPRETATION
- **Dual-axis difficulty scaling:** As the defender accumulates damage (lower health), the minigame scales difficulty on **two** axes simultaneously: the target zone shrinks (`31.8%` → `23.6%` → `7.1%`) and the cursor sweeps faster (`1702 ms` → `1468 ms` → `1001 ms` period).
- **Lessons for Thumb War (§4.6):**
  - Our `8% + 22% × (Grip/100)` sweet-zone formula (`8%–30%`) aligns closely with the observed `7.1%–31.8%` range.
  - Our proposed `36 f` (`600 ms` at 60 fps) sweep period is **1.7×–2.8× faster** than the observed `1001–1702 ms` sweeps; a `54–72 f` (`900–1200 ms`) base period may be more readable on mobile while preserving urgency under a 1.5 s count.
  - The dynamic red → green zone highlight when the cursor enters the sweet spot is a strong, zero-text readability cue we should adopt.

---

## 2. Reversal Windows

### OBSERVED
- **Triggers:**
  - Startup of incoming strikes and grapples (`DMaOtKrPbAA.mp4` `13:41–13:59`; `LMmyEuaNbMA.mp4` `00:46`, `01:48`, `05:00`).
  - Aerial / turnbuckle attacks (`LMmyEuaNbMA.mp4` `01:01`, `01:31`, `05:42`).
  - **Mid-move reversals** during multi-stage grapples (`DMaOtKrPbAA.mp4` `14:01`).
  - *(Distinct mechanic)* **Breakers** (`DMaOtKrPbAA.mp4` `14:54–15:20`): RPS button-match guesses (`Light`/`Heavy`/`Grab`) during grapples or strike combos, with no timing prompt.
- **Two-phase prompt structure (`LMmyEuaNbMA.mp4`, 29.97 fps):**
  1. **Pre-window telegraph:** A dim/translucent button icon appears above the defender before the window opens.
  2. **Active window:** The icon flashes bright white/glowing.
- **Frame-stepped reversal window samples (`n=10` unpaused samples):**

| Video (fps) | Sample (`mm:ss.ff` start → end) | Telegraph (dim) | Active window (bright) | Outcome |
|---|---|---|---|---|
| `LMmyEuaNbMA` (29.97) | `00:46.00` → `00:46.14` | 9 f (300 ms) | **6 f (200 ms)** | Unpressed / end of window |
| `LMmyEuaNbMA` (29.97) | `01:01.03` → `01:01.12` | 6 f (200 ms) | **4 f (133 ms)** | Pressed (reversed) |
| `LMmyEuaNbMA` (29.97) | `01:30.25` → `01:31.11` | 11 f (367 ms) | **6 f (200 ms)** | Pressed (reversed) |
| `LMmyEuaNbMA` (29.97) | `01:41.02` → `01:41.14` | 8 f (267 ms) | **5 f (167 ms)** | Missed → lockout |
| `LMmyEuaNbMA` (29.97) | `01:48.00` → `01:48.11` | 6 f (200 ms) | **6 f (200 ms)** | Active window |
| `LMmyEuaNbMA` (29.97) | `04:59.27` → `05:00.08` | 7 f (234 ms) | **5 f (167 ms)** | Active window |
| `LMmyEuaNbMA` (29.97) | `05:42.02` → `05:42.07` | 3 f (100 ms) | **3 f (100 ms)** | Pressed (reversed) |
| `DMaOtKrPbAA` (59.94) | `13:48.26` → `13:48.37` | not observable | **12 f (200 ms)** | Pressed → 9 f (150 ms) green |
| `DMaOtKrPbAA` (59.94) | `13:58.22` → `13:58.28` | not observable | **7 f (117 ms)** | Pressed → 9 f (150 ms) green |
| `DMaOtKrPbAA` (59.94) | `14:21.10` → `14:21.15` | not observable | **6 f (100 ms)** | Fast strike window |

- **Summary ranges (`n=10`):**
  - Active reversal window: **100–200 ms** (3–6 f at 29.97 fps; 6–12 f at 59.94 fps).
  - Pre-window telegraph (`LMmyEuaNbMA.mp4`, `n=7`): **100–367 ms** (3–11 f at 29.97 fps).
- **Feedback:**
  - **Success:** Prompt flashes **green** for ~150 ms (`DMaOtKrPbAA.mp4` `13:48.38–13:48.46`, `13:58.29–13:58.37`) and transitions immediately into a counter animation.
  - **Failure / Lockout:** Missed/mistimed input spawns a **yellow circular cooldown ring** (`LMmyEuaNbMA.mp4` `01:41.18+`, `01:52–01:56`). In 2K26, reversals also drain stamina; empty stamina shows a **purple circular lockout icon** (`DMaOtKrPbAA.mp4` `14:23–14:25`) that disables reversals until stamina recovers.

---

## 3. Danger Cues & New-Player Confusions

### OBSERVED
- **Pre-pin danger cues:**
  - Health bar shrinking from green into red, paired with an orange/red body-damage silhouette (`LMmyEuaNbMA.mp4` `05:56`).
  - Stamina-empty purple reversal-lockout ring (`DMaOtKrPbAA.mp4` `14:23–14:25`), signaling inability to reverse finishers or pin setups.
  - During the pin: narrow red target zone (`09:22`), fast cursor sweep, and dynamic red→green zone flip (`09:52`).
- **New-player confusions:**
  1. **Dim telegraph vs. active prompt (`LMmyEuaNbMA.mp4` `01:41`):** Pressing during the dim pre-window icon (`100–367 ms` early) fails and triggers a cooldown lockout.
  2. **Overlapping counter systems (`DMaOtKrPbAA.mp4` `13:41–15:20`):** Timed reversals (`Y`/`Triangle`), RPS Breakers (`Light`/`Heavy`/`Grab` guesses with no prompt), and Dodges (`Away + Reversal`) compete for the player's defensive mental model.
  3. **Split visual attention (`09:22`, `09:52`):** The timed pin meter sits off-center near the lower-right mat, pulling eyes away from the referee's count and the wrestlers' shoulders.
  4. **Silent stamina lockout (`14:23–14:25`):** Reversals stop working at zero stamina, indicated only by a small purple ring.

### INTERPRETATION
- **Design takeaways for Thumb War:** Keep one unified counter verb (Counter / Parry on Lunge), avoid fake-out pre-window icons that punish early presses, and anchor the kick-out arc directly around the pinned thumb so the player never splits gaze between the meter and the count.

---

```json
{
  "job": "C1",
  "kickout": {
    "input": "Flick Right Stick Up (timed pin) or tap/hold face button (rapid pin); Thumb War uses one flick up on timed arc",
    "zone_pct": [7.1, 31.8],
    "sweep_period_ms": 1468,
    "scales_with": "defender damage / remaining health (lower health shrinks zone 31.8% -> 7.1% and speeds sweep 1702 ms -> 1001 ms)"
  },
  "reversal": {
    "window_ms": [100, 200],
    "triggers": [
      "strike startup",
      "grapple startup",
      "aerial or turnbuckle attack",
      "mid-move checkpoint during multi-stage grapple"
    ],
    "feedback": "dim pre-window telegraph (100-367 ms) -> bright active icon (100-200 ms); green flash (~150 ms) on success; yellow cooldown ring on miss; purple lockout ring when stamina is empty"
  },
  "danger_cues": [
    "health bar depleted into red",
    "body/limb damage silhouette turning orange/red",
    "purple stamina-empty reversal lockout ring",
    "narrow red kick-out zone with fast sweep speed",
    "dynamic red-to-green zone highlight when cursor enters sweet spot"
  ],
  "confusions": [
    "dim pre-window reversal icon baits early presses that trigger miss lockout",
    "three overlapping defensive systems (timed reversals, RPS breakers, dodges)",
    "off-center kick-out bar splits attention from referee count",
    "stamina-gated reversal lockout indicated only by a small purple icon"
  ]
}
```
