# C4 · Reversal "Readability" (UX)

**Reference video:**
- `LMmyEuaNbMA.mp4` — 1920×1080, **29.97 fps** (33.37 ms/frame), 09:01.14

**Measurement method:** Audio narration was transcribed to capture how the player reads and times reversals. Overview grids (`0.2 fps`) and native-fps (`29.97 fps`) frame sequences (`00:45–00:47`, `01:40–01:42.5`) were stepped frame-by-frame alongside `C1-pin-kickout.md`'s 7 reversal samples from the same video.

---

## 1. How the Game Signals & Teaches Reversals

### OBSERVED
- **Two-phase prompt structure (`LMm_0045_sheet.jpg`, `LMm_0140_sheet.jpg`, `n=7`):**
  1. **Pre-window telegraph (dim/translucent icon):** Appears above the defender's head **100–367 ms** (`3–11 f` at 29.97 fps) before the reversal is actually valid (`00:46.00`, `01:01.03`, `01:30.25`, `01:41.02`, `01:48.00`, `04:59.27`, `05:42.02`).
     - At `00:46` (`LMm_0045_sheet.jpg`), the attacker lifts the defender (`00:46.27`), the dim icon is visible for `9 f` (`300 ms`), and then flips bright white for `6 f` (`200 ms`).
     - At `01:41` (`LMm_0140_sheet.jpg`), the dim icon is visible for `8 f` (`267 ms`), flips bright white for `5 f` (`167 ms`), and on miss immediately spawns a **yellow circular cooldown ring** (`01:41.18+`).
  2. **Active window (bright white/glowing icon):** Lasts **100–200 ms** (`3–6 f` at 29.97 fps, `n=7`).
  3. **Miss lockout cue:** Pressing too early (during the dim telegraph) or missing spawns a **yellow circular cooldown ring** above the character (`01:41.18+`, `01:52–01:56`).
- **How players adapt (`LMmyEuaNbMA.mp3` `00:37–06:00`):**
  - Because `100–200 ms` is at or below human visual reaction time, the player explicitly avoids waiting for the prompt to turn bright and instead **reads the opponent's approach** (*"every time he gets closer, I'm gonna double tap"*, `05:44–05:49`) and **double-taps** (`00:45–01:09`, `02:13–02:29`).
  - The game also splits defensive inputs across **three** different prompts/guesses: standard reversals (`△`), strike/grapple combo breakers (`□` + `×` simultaneous guess, `02:37–02:58`), and Irish whip (`○`, `03:00–03:07`).

### INTERPRETATION
- **Why the dim-to-bright prompt fails new players:** Showing a button icon *before* it is legal to press (`100–367 ms` early) baits reflexive presses and punishes the player with a miss lockout.
- **Why players resort to double-tapping:** A `100–200 ms` active window with no physical wind-up distinction forces players into rhythm guessing rather than clean visual reads.

---

## 2. Lessons for Thumb War (Counter & Reverse-Pin Cues)

### INTERPRETATION
1. **Replace "almost-ready" UI icons with physical anticipation poses (Counter):**
   - Never show a dim Counter prompt before the window opens. Instead, make **Lunge** (`12 f = 200 ms` startup + `6 f = 100 ms` active) and **Flank** (`8 f` startup + `8 f` active) clearly readable from the thumb's **wind-up pose** (bible §6.3), so the player reacts to the *motion* rather than waiting for a floating button icon.
2. **Keep one unified Counter verb:**
   - Avoid splitting defense into 3 separate button rules (`△` vs `□/×` vs `○`). In Thumb War, **Counter** is always *"swipe into the incoming attack"* during its Startup or Active frames (§4.3).
3. **Make the Reverse-pin window unmistakable on the Kick-out arc (§4.6):**
   - Since Reverse-pin only triggers when the defender has `> 50 Grip` and lands in the **center 30%** of the sweet zone, visually differentiate that inner 30% core (e.g., bright gold core inside the green sweet zone, plus a subtle pulse when `Grip > 50`) so the player sees the reversal target without extra text.
4. **Clear miss/whiff feedback:**
   - Keep a crisp, unmistakable failure cue on a mistimed Counter (our `20 f` whiff recovery pose + audio whiff + brief visual indicator), analogous to 2K25's yellow cooldown ring, so players learn that spamming Counter is punishable.

---

```json
{
  "job": "C4",
  "fps_measured": 29.97,
  "prompt_phases": {
    "dim_telegraph_ms": [100, 367],
    "active_window_ms": [100, 200],
    "miss_feedback": "yellow circular cooldown ring above character head"
  },
  "player_workarounds": [
    "double-tapping reversal button on approach rather than reacting to prompt flash",
    "simultaneous two-button mashing for strike combo breakers"
  ],
  "lessons_for_thumb_war": [
    "never show a dim pre-window icon that punishes early presses; use Lunge/Flank physical wind-up poses for Counter reads",
    "keep one unified Counter verb (swipe into incoming attack) instead of 3 overlapping defensive systems",
    "highlight the center 30% of the Kick-out sweet zone distinctly when Grip > 50 so Reverse-pin is readable at a glance",
    "give mistimed Counters a clear 20-frame whiff recovery cue so players learn not to spam"
  ]
}
```
