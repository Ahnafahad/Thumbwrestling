# A1 · Move Taxonomy & Timing

**Videos analysed (local files):**
- `xyCXJSDTTSk.mp4` — World Thumb Wrestling Championships (native **25 fps**, 466.40 s; real unscripted tournament bouts)
- `sX57NNwIHPo.mp4` — Vinnie Victory vs. Big Time (native **29.97 fps**, 210.01 s; staged/choreographed wrestling show with cutaways)
- `Y17YCir0Ki8.mp4` — How to Win at Thumb Wrestling (native **30 fps**, 76.77 s; instructional)
- `UvLzj6F4c_o.mp4` — How To Win At Thumb War (native **30 fps**, 32.70 s; 3D animated instructional)

**Measurement method:**
- Videos were skimmed at 1–2 fps and then inspected at **10–24 fps** (41.7–100 ms per sampled frame) using direct frame-by-frame video reading.
- Native fps and durations were verified with `ffprobe`.
- In all sample tables below, `mm:ss.ff` uses `.ff` = **frame index within the second** at that video's native fps (`00–24` for 25 fps; `00–29` for 29.97/30 fps), converted from the sampled timestamp (`frame = round(subsec_ms * fps / 1000)`).
- Because `xyCXJSDTTSk.mp4` uses a miniature wooden wrestling ring whose side walls often occlude the thumbs from side-angle cameras, frame-level lunge/dodge measurements are restricted to un-occluded overhead/high-angle shots (`xyCXJSDTTSk` 03:57–04:06) and un-walled bouts (`sX57NNwIHPo`).

---

## Moves

### OBSERVED

1. **Pre-bout Chant Tap (`lateral` / rhythmic)**
   - **Description:** Opponents hook fingers and tap/bounce their thumbs side-to-side (or up-and-down) in rhythm during the starting chant ("1, 2, 3, 4, I declare a thumb war").
   - **Direction:** `lateral` (alternating left/right pass).
   - **Frequency:** Observed at the start of every complete bout (**n=7** visible intros across `xyCXJSDTTSk`, `sX57NNwIHPo`, `Y17YCir0Ki8`).
   - **Example timestamps:** `xyCXJSDTTSk` `01:36`–`01:38`, `06:22`–`06:24`; `sX57NNwIHPo` `01:04`–`01:07`; `Y17YCir0Ki8` `00:24`–`00:34`.

2. **Hold-and-Wait / Upright Guard (`up`)**
   - **Description:** Thumb held upright or slightly angled back near neutral, waiting for the opponent to commit before reacting or counter-lunging.
   - **Direction:** `up` (neutral guard).
   - **Frequency:** Continuous baseline posture between exchanges (**n=10+** instances).
   - **Example timestamps:** `xyCXJSDTTSk` `03:57`–`03:58`, `06:26`–`06:28`; `Y17YCir0Ki8` `00:34`.

3. **Tuck / Low Guard (`down`)**
   - **Description:** Thumb is tucked low/flexed toward the player's own palm to reduce exposed height and bait the opponent into overreaching.
   - **Direction:** `down` (toward own palm).
   - **Frequency:** Observed in tutorial instruction and real defensive play (**n=4** clear instances).
   - **Example timestamps:** `UvLzj6F4c_o` `00:10`–`00:20` (explicitly taught); `xyCXJSDTTSk` `03:58.23` (defensive duck under lunge), `04:01.06`.

4. **Feint / Probe / Circling (`lateral`)**
   - **Description:** Small lateral sweeps, circles, or partial forward twitches without committing to a full press, used to test reaction or bait an early dodge.
   - **Direction:** `lateral` / `forward` (short).
   - **Frequency:** Frequent in real bouts (**n=8+** exchanges).
   - **Example timestamps:** `xyCXJSDTTSk` `03:57.00`–`03:58.08`, `06:24.15`–`06:31.12`; `Y17YCir0Ki8` `00:47`–`00:54` (explicitly demonstrated as "be unpredictable").

5. **Lunge (`forward`)**
   - **Description:** Rapid forward-and-downward sweep of the thumb tip across the center line toward the opponent's thumb to establish top control and press.
   - **Direction:** `forward`.
   - **Frequency:** Primary offensive action (**n=15+** observed across all videos).
   - **Example timestamps:** `xyCXJSDTTSk` `03:58.15`, `04:00.04`, `04:01.07`, `04:03.17`; `sX57NNwIHPo` `01:07.10`, `01:07.27`, `01:08.09`; `Y17YCir0Ki8` `00:45`, `01:02`; `UvLzj6F4c_o` `00:21`.

6. **Side Dodge / Sway (`lateral`)**
   - **Description:** Pulling the thumb tip laterally left or right (often with wrist/knuckle rotation) out of the path of an incoming lunge.
   - **Direction:** `lateral`.
   - **Frequency:** Primary defensive response (**n=6+** clear un-occluded dodges).
   - **Example timestamps:** `xyCXJSDTTSk` `03:58.18`, `04:01.10`; `Y17YCir0Ki8` `00:50`–`00:53`.

7. **Retreat / Pull-Back (`back`)**
   - **Description:** Pulling the thumb back toward one's own base/knuckle to evade an incoming lunge or reset spacing.
   - **Direction:** `back`.
   - **Frequency:** Common paired with side dodge (**n=4+** clear instances).
   - **Example timestamps:** `xyCXJSDTTSk` `04:00.07`; `UvLzj6F4c_o` `00:11`–`00:13`.

8. **Pin (`down`)**
   - **Description:** Pressing the opponent's thumb down onto the base/fist (targeting the IP/MCP knuckle or nail/tip) and holding immobilizing pressure until the count completes.
   - **Direction:** `down`.
   - **Frequency:** Bout-ending move (**n=10+** pins observed).
   - **Example timestamps:** `xyCXJSDTTSk` `01:40`, `04:03.23`, `04:19`, `06:35.24`, `07:03`; `sX57NNwIHPo` `02:41`; `UvLzj6F4c_o` `00:22`–`00:31`.

9. **Escape / Kick-out (`up` / `lateral`)**
   - **Description:** Wiggling, twisting, or forcefully pulling/flicking upward out from under a pin before the count finishes.
   - **Direction:** `up` (or `lateral` twist).
   - **Frequency:** Observed in both real and staged bouts (**n=8+** attempts).
   - **Example timestamps:** `xyCXJSDTTSk` `04:04.00` (failed wiggle), `06:32.26` (successful escape); `sX57NNwIHPo` `01:07.20`, `01:08.05`, `01:08.18`, `01:09.02`, `01:39.15`; `Y17YCir0Ki8` `00:46.02`.

10. **Clash / Slam (`forward` / `down`)**
    - **Description:** Both thumbs strike into each other mid-air or lock tip-to-tip/pad-to-pad before separating.
    - **Direction:** `forward`.
    - **Frequency:** Occasional in real bouts, frequent in staged TWF (**n=4+**).
    - **Example timestamps:** `xyCXJSDTTSk` `06:24.15`; `sX57NNwIHPo` `01:12.12`–`01:13.07`.

---

## Timings

### OBSERVED

#### 1. Lunge onset → contact (`lunge_to_contact`)
- **Real tournament (`xyCXJSDTTSk`, 25 fps, un-occluded overhead bout):** **166–250 ms** (**n=4**, median **188 ms**).
- **Staged show (`sX57NNwIHPo`, 29.97 fps, rapid exchange):** **150–200 ms** (**n=4**, median **150 ms**).
- **Combined range:** **150–250 ms** (**n=8**).

| # | Video | Native FPS | Start (`mm:ss.ff`) | End (`mm:ss.ff`) | Duration (ms) | Context / Notes |
|---|---|---|---|---|---|---|
| 1 | `xyCXJSDTTSk` | 25 | `03:58.15` | `03:58.20` | 208 | Top thumb lunge toward foreground (measured at 24 fps) |
| 2 | `xyCXJSDTTSk` | 25 | `04:00.05` | `04:00.09` | 167 | Foreground thumb counter-lunge |
| 3 | `xyCXJSDTTSk` | 25 | `04:01.07` | `04:01.11` | 166 | Top thumb lunge |
| 4 | `xyCXJSDTTSk` | 25 | `04:03.21` | `04:04.03` | 250 | Decisive lunge into pin |
| 5 | `sX57NNwIHPo` | 29.97 | `01:07.10` | `01:07.16` | 200 | Purple mask lunge (measured at 20 fps, staged) |
| 6 | `sX57NNwIHPo` | 29.97 | `01:07.27` | `01:08.01` | 150 | Grey/red mask lunge (staged) |
| 7 | `sX57NNwIHPo` | 29.97 | `01:08.09` | `01:08.13` | 150 | Purple mask lunge (staged) |
| 8 | `sX57NNwIHPo` | 29.97 | `01:08.24` | `01:08.28` | 150 | Grey/red mask lunge (staged) |

#### 2. Dodge reaction time after opponent's lunge onset (`dodge_reaction`)
- **Real tournament (`xyCXJSDTTSk`, 25 fps):** **125 ms** (**n=3**).
- **Confidence note:** **Low confidence** on pure visual-reaction attribution — at 125 ms (below typical ~180–220 ms human visual choice-reaction time), defenders are likely reacting to *pre-lunge* wrist/thumb anticipation cues or executing rhythm-based predictive dodges.

| # | Video | Native FPS | Opponent Lunge Onset (`mm:ss.ff`) | Defender Dodge Onset (`mm:ss.ff`) | Delay (ms) | Context / Notes |
|---|---|---|---|---|---|---|
| 1 | `xyCXJSDTTSk` | 25 | `03:58.15` | `03:58.18` | 125 | Foreground thumb ducks/tilts away |
| 2 | `xyCXJSDTTSk` | 25 | `04:00.05` | `04:00.08` | 125 | Top thumb pulls back/sideways |
| 3 | `xyCXJSDTTSk` | 25 | `04:01.07` | `04:01.10` | 125 | Foreground thumb rotates sideways |

#### 3. Pin duration until the call (`pin_duration_to_call`)
- **Real tournament (`xyCXJSDTTSk`, 25 fps):** **2,600–10,900 ms** (**n=4** visible full pins; 1 additional pin cut at ≥ 2,250 ms before call).
  - Standard quick pins where the pinner immediately recites the winning chant: **2,600–3,290 ms** (**n=3**).
  - Hard-fought men's final pin with struggle/delay before completing the chant: **~10,900 ms** (**n=1**, low confidence due to camera cut/angle).
- **Instructional (`Y17YCir0Ki8`, 30 fps):** **3,200 ms** (**n=1**, narrated as "five seconds" while counting 1–5 quickly).
- **Staged show (`sX57NNwIHPo`, 29.97 fps):** **~1,600–3,400 ms** (staged 3-count, **n=1**, cutaways interrupt exact onset).

| # | Video | Native FPS | Pin Lock (`mm:ss.ff`) | Call / Release (`mm:ss.ff`) | Duration (ms) | Context / Notes |
|---|---|---|---|---|---|---|
| 1 | `xyCXJSDTTSk` | 25 | `01:40.13` | `01:43.20` | ≥ 3,292 | White/blue bout; cut right as call finishes |
| 2 | `xyCXJSDTTSk` | 25 | `04:19.03` | `04:21.18` | 2,600 | Men's bout; clean pin to release |
| 3 | `xyCXJSDTTSk` | 25 | `06:35.24` | `06:38.17` | 2,733 | Women's final; pin to "I win the thumb war" |
| 4 | `xyCXJSDTTSk` | 25 | `07:03.22` | `07:14.19` | ~10,900 | Men's final; long hold before chant/call (low confidence) |
| 5 | `Y17YCir0Ki8` | 30 | `01:03.18` | `01:06.24` | 3,200 | Instructional 5-count demonstration |

#### 4. Escape attempts & success
- **Real tournament (`xyCXJSDTTSk`):**
  - `04:04.00`–`04:04.12`: Defender wiggles/twists under knuckle pin → **Failed** (pin held).
  - `06:32.12`–`06:32.26`: Defender pulls/twists out of brief pin (~467 ms hold) → **Succeeded**.
- **Staged show (`sX57NNwIHPo`):**
  - `01:07.18`–`01:09.04`: 4 consecutive rapid pin-and-escape reversals (~100–200 ms each) → **4/4 Succeeded** (choreographed).
  - `01:39.12`–`01:39.18`, `01:47.04`–`01:47.18`: Rapid escapes → **Succeeded** (choreographed).
- **Instructional (`Y17YCir0Ki8`):**
  - `00:45.20`–`00:46.10`: Defender pulls free after ~417 ms → **Succeeded**.

---

## Bout lengths

### OBSERVED

Only **1** complete unedited real tournament bout from "go" to pin call is visible without jump cuts (`xyCXJSDTTSk` women's final, `06:24.15` to `06:38.17` = **13.93 s**). All other bouts in `xyCXJSDTTSk` and `sX57NNwIHPo` are edited mid-bout or shown as highlights.
- **Unedited complete bout:** **13.93 s** (**n=1**, `xyCXJSDTTSk` `06:24.15`–`06:38.17`).
- **Partial/edited tournament clips observed (lower bound only):** `01:38`–`01:43` (≥ 5 s), `03:57`–`04:06` (≥ 9 s), `06:54`–`07:14` (≥ 20 s).
- **Staged show (`sX57NNwIHPo`):** `01:07`–`02:44` (~97 s total including commentary cutaways; **not representative** of real bout length).
- **Stated round time limit (`xyCXJSDTTSk` `00:14`):** **60 s** maximum per round.

*Confidence note:* **Low confidence** on real-world bout-length distribution (`n=1` unedited complete bout).

---

## Pin & foul rules

### OBSERVED

- **Pin rule (`xyCXJSDTTSk` `00:25`–`00:39`):** A player must hold the opponent's thumb pinned down long enough to say **"One, two, three, four, I win the thumb war"** clearly and audibly (in practice **~2.6–3.3 s**). In `Y17YCir0Ki8` (`01:03`), the casual schoolyard rule is stated as a **5-second** pin.
- **Pin contact point (`UvLzj6F4c_o` `00:22`–`00:31`, `xyCXJSDTTSk` `04:03`–`04:06`):** Effective pins press down on the opponent's **IP/MCP knuckle** rather than the tip, preventing them from wiggling/slipping free.
- **Match format (`xyCXJSDTTSk` `00:14`):** Best of 3 rounds, 60-second rounds.
- **Fouls observed:**
  1. **Lifting elbows off the table** (`xyCXJSDTTSk` `00:38`, `04:33`: *"Elbows down. Get that elbow down, son."*).
  2. **Withdrawing a thumb / breaking the grip** (`xyCXJSDTTSk` `06:31`: *"One more withdrawal and that's going to be a red card."*).
  3. **Using other fingers** — `not observable` in the 4 videos (no violation shown or cited).

---

## Tricks

### OBSERVED

1. **Over-aggressive early pin bait (`UvLzj6F4c_o` `00:00`–`00:09`)** — **Type:** `mind`
   - *Mechanic:* Novice players lunge/pin immediately at "go", leaving their thumb extended and open to a counter.
2. **Low Tuck + Fatigue/Overreach Bait (`UvLzj6F4c_o` `00:10`–`00:20`)** — **Type:** `mind`
   - *Mechanic:* Keep your thumb tucked low against your palm and evade while the opponent chases, tiring them out and baiting an overreach.
3. **Knuckle Pin instead of Tip Pin (`UvLzj6F4c_o` `00:21`–`00:31`)** — **Type:** `strength` (leverage/mechanics)
   - *Mechanic:* Snap over the opponent's thumb and press down hard at the knuckle (IP/MCP) rather than the tip so they cannot wiggle free.
4. **Unpredictable Movement & Pattern Reading (`Y17YCir0Ki8` `00:46`–`00:54`)** — **Type:** `mind`
   - *Mechanic:* Watch the opponent closely to predict their lunges while keeping your own lateral/feint movements unpredictable.
5. **Distraction Resistance (`Y17YCir0Ki8` `00:55`–`01:01`)** — **Type:** `mind`
   - *Mechanic:* Focus solely on the opponent's thumb and ignore external distractions.
6. **Opening-Window Lunge (`Y17YCir0Ki8` `01:01`–`01:07`)** — **Type:** `reflex`
   - *Mechanic:* Wait for a clear opening, then lunge decisively into a pin.

---

## Design implications for §4

### INTERPRETATION

1. **Lunge timing vs. §4.3:**
   - Real lunges hit contact in **166–250 ms** (10–15 frames at 60 Hz), and staged rapid strikes in **150–200 ms**.
   - In Bible §4.3, **Jab** is `S=4, A=4` (133 ms to active end) and **Lunge** is `S=12, A=6` (200 ms to active onset, 300 ms total). This aligns remarkably well with real-world lunge contact (**166–250 ms**)!
   - However, real defenders showed **125 ms** dodge onsets (`n=3`), which means in real thumb wrestling people react to *early startup posture* or *rhythm* rather than waiting for full extension. Keeping Lunge `S=12` (200 ms) gives human players a fair visual reaction window on mobile screens without requiring mind-reading.
2. **Pin duration vs. §4.6:**
   - Real tournament pins last **2.6–3.3 s** (the spoken chant "1, 2, 3, 4, I win the thumb war"). Bible §4.6 specifies **3 beats × 30 f = 1.5 s** (and 0.75 s in Sudden Grip). That is intentionally **~2× faster** than real life to fit our strict **30-second bout** cap (§4.7), which is a good arcade pacing choice — especially since our single unedited real bout already lasted **13.93 s**.
3. **Knuckle pin & Tuck mechanics (§4.2, §4.3):**
   - `UvLzj6F4c_o` highlights two real mechanics our sim already models well: **Tuck** (lowering height `h` to reduce profile and bait overreach) and **knuckle-level pin** (landing on the opponent's upper thumb rather than chasing the tip).
4. **Withdrawal foul → Grip Slip (§4.8):**
   - Real referees penalize withdrawing the thumb from the grip (red card warning). Our **Slipped** state at 0 Grip maps cleanly to this rule without needing a separate foul button.

---

```json
{
  "job": "A1",
  "fps_measured": 25,
  "moves": [
    {
      "name": "Pre-bout Chant Tap",
      "description": "Rhythmic side-to-side or up-down thumb tapping during the starting chant",
      "direction": "lateral",
      "frequency": 7,
      "timestamps": ["01:36", "06:22", "01:04", "00:24"]
    },
    {
      "name": "Hold-and-Wait",
      "description": "Thumb held upright near neutral waiting for opponent commitment",
      "direction": "up",
      "frequency": 10,
      "timestamps": ["03:57", "06:26", "00:34"]
    },
    {
      "name": "Tuck",
      "description": "Thumb tucked low toward palm to reduce target profile and bait overreach",
      "direction": "down",
      "frequency": 4,
      "timestamps": ["00:10", "03:58", "04:01"]
    },
    {
      "name": "Feint / Probe",
      "description": "Small lateral sweeps, circles, or partial forward twitches to bait reactions",
      "direction": "lateral",
      "frequency": 8,
      "timestamps": ["03:57", "06:24", "00:47"]
    },
    {
      "name": "Lunge",
      "description": "Rapid forward-and-downward sweep across center line toward opponent thumb",
      "direction": "forward",
      "frequency": 15,
      "timestamps": ["03:58", "04:00", "04:01", "04:03", "01:07", "00:45"]
    },
    {
      "name": "Side Dodge",
      "description": "Lateral evasion left or right out of an incoming lunge path",
      "direction": "lateral",
      "frequency": 6,
      "timestamps": ["03:58", "04:01", "00:50"]
    },
    {
      "name": "Retreat",
      "description": "Pulling thumb back toward own base to evade or reset spacing",
      "direction": "back",
      "frequency": 4,
      "timestamps": ["04:00", "00:11"]
    },
    {
      "name": "Pin",
      "description": "Pressing opponent thumb down onto the base/fist (knuckle or tip) until count",
      "direction": "down",
      "frequency": 10,
      "timestamps": ["01:40", "04:03", "04:19", "06:35", "07:03", "00:22"]
    },
    {
      "name": "Escape / Kick-out",
      "description": "Wiggling, twisting, or pulling upward out from under a pin",
      "direction": "up",
      "frequency": 8,
      "timestamps": ["04:04", "06:32", "01:07", "00:46"]
    },
    {
      "name": "Clash",
      "description": "Both thumbs strike into each other mid-air or lock pad-to-pad",
      "direction": "forward",
      "frequency": 4,
      "timestamps": ["06:24", "01:12"]
    }
  ],
  "timings_ms": {
    "lunge_to_contact": [208, 167, 166, 250, 200, 150, 150, 150],
    "dodge_reaction": [125, 125, 125],
    "pin_duration_to_call": [3292, 2600, 2733, 10900, 3200]
  },
  "bout_lengths_s": [13.93],
  "pin_rule": "Hold opponent thumb down while reciting 'One, two, three, four, I win the thumb war' clearly and audibly (or 5-second count in casual rules), with elbows on the table.",
  "fouls": [
    "Lifting elbows off the table",
    "Withdrawing a thumb / breaking the hand clasp",
    "Using other fingers (not observable in analysed footage)"
  ],
  "tricks": [
    {
      "name": "Over-aggressive early pin bait",
      "type": "mind",
      "timestamp": "00:00"
    },
    {
      "name": "Low tuck + fatigue/overreach bait",
      "type": "mind",
      "timestamp": "00:10"
    },
    {
      "name": "Knuckle pin instead of tip pin",
      "type": "strength",
      "timestamp": "00:21"
    },
    {
      "name": "Unpredictable movement & pattern prediction",
      "type": "mind",
      "timestamp": "00:46"
    },
    {
      "name": "Distraction resistance",
      "type": "mind",
      "timestamp": "00:55"
    },
    {
      "name": "Opening-window lunge",
      "type": "reflex",
      "timestamp": "01:01"
    }
  ]
}
```
