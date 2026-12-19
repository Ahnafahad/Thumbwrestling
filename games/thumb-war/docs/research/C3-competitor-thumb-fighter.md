# C3 · Competitor Teardown: Thumb Fighter

**Reference video:**
- `4cNUq7BmDmo.mp4` — 1920×1080, **30.00 fps** (33.33 ms/frame), 11:04.93

**Measurement method:** 0.2 fps (`5 s/tile`) overview grids across the full 11:04 video and a 1 fps (`1 s/tile`) breakdown of Match 1 (`00:22–00:54`) were inspected to measure round counts, match lengths, controls, modes, and progression loops. Mechanics and UX only; no character or UI art is described for copying.

---

## 1. Controls, Camera & Modes

### OBSERVED
- **Controls (`00:27–00:52`, `01:15–02:25`):**
  - Single-input tap/hold mechanic: pressing/holding bends the player's thumb downward onto the opponent's thumb to deal damage/pin; releasing returns to upright neutral.
  - No lateral movement, no directional dodge, no parry/counter, and no feint-cancel system.
  - **Super/Special meter:** A secondary meter below the health bar fills during exchanges (`00:33`, `00:44`); when full, the next attack triggers a heavy slam with a full-screen white impact flash (`00:34`, `00:45`).
- **Camera (`00:25–00:55`, `01:15–02:25`, `04:15–05:45`, `09:50–10:35`):**
  - Fixed **side-profile 2D** view showing two interlocked hands facing each other horizontally.
- **Modes (`01:00–01:10`, `05:50–08:10`):**
  - `P1 VS P2` (`01:00`, local/versus).
  - `TOURNAMENT` (`08:10`).
  - `FLAPPY THUMB` (`01:05–01:10`, `05:50–08:05`: arcade minigame variants—timed hit target and endless tap-to-jump inside an in-game phone prop).

---

## 2. Match Length, Progression & Monetization

### OBSERVED
- **Match length (`n=4` full matches):**
  - Match 1 (`00:25–00:52`): **27 s** (Round 1: `12 s`, Round 2: `10 s`).
  - Match 2 (`01:15–02:25`): **~70 s** (2 rounds).
  - Match 3 (`04:15–05:45`): **~90 s** (2 rounds).
  - Match 4 (`09:50–10:35`): **~45 s**.
  - **Format:** Best-of-3 rounds (`0/1` round-win pips displayed under each health bar).
- **Progression & Monetization (`00:15`, `00:55`, `01:00`, `02:35–03:55`, `08:15–09:40`):**
  - Soft currency (Coins) awarded per match (`+130` score → coins at `00:55`).
  - **Rewarded ads:** `x2` coin multiplier button on the victory screen (`00:55`) and a `+100` free-coins ad button on the main menu (`01:00`).
  - **Skin/fighter unlock carousel:** Silhouetted fighters unlocked for `1000` coins each (`02:35–03:55`, `08:15–09:40`).
- **Presentation principles (non-copying):**
  - High-contrast silhouettes against a flat background keep the two thumbs immediately separable; combo callouts (`FIRST HIT`, `2 HIT`, `3 HIT`, `4 HIT`) and `KO` overlays communicate hit confirmation without text-heavy HUDs.

---

## 3. What Works, What's Weak & 5 Ways Thumb War Must Be Better

### OBSERVED & INTERPRETATION
- **What works:**
  - Zero-barrier 1-input control that anyone understands in 2 seconds.
  - Brisk 27–90 s best-of-3 pacing with clear round pips.
  - Punchy hit-combo callouts (`FIRST HIT`, `2 HIT`, `3 HIT`) and unmistakable super-hit feedback.
  - Clear silhouette-based cosmetic/fighter unlock loop.
- **What's weak:**
  - One-dimensional depth: only vertical downward slam timing/mashing; no lateral flanks, dodges, or parries.
  - No stamina or anti-mash penalty, rewarding frantic tapping over reads.
  - No dramatic pin-escape / kick-out or reversal mechanic—KO happens as soon as the health bar empties.
  - No online PvP or instant friend-link matchmaking.
  - Ad-driven economy (`x2` victory multiplier, `+100` menu ad prompt).
- **5 concrete ways Thumb War must be better:**
  1. **Multi-directional thumb combat:** Half/full swipes for Jab, Lunge, Tuck, Retreat, Step, and Flank instead of 1-axis downward slamming.
  2. **Read-vs-react mind game:** Unreactable Jabs (`~133 ms`) vs reactable Lunges (`~300 ms`) with directional Counters and Parries.
  3. **Grip stamina & anti-mash penalty:** Fumble and `Slipped` lockout punish mindless mashing.
  4. **30-second escalation + Pin/Kick-out drama:** Three escalating phases (`Opening Clash` → `Sweaty Palms` → `Sudden Grip`) and a 1-flick Kick-out / Reverse-pin climax.
  5. **Zero-friction online PvP & zero ads:** Instant link-to-fight Quick Match and Challenge-a-Friend with no ads during or between bouts.

---

```json
{
  "job": "C3",
  "controls": "single-input tap/hold to slam thumb downward onto opponent; release to return; automatic super slam when secondary meter is full",
  "camera": "fixed 2D side-profile showing two interlocked hands facing horizontally",
  "match_length_s": [27, 90],
  "modes": ["P1 VS P2", "Tournament", "Flappy Thumb minigames"],
  "monetization": [
    "soft currency coins earned per match",
    "1000-coin character/skin unlock carousel",
    "x2 coin rewarded-ad button on victory screen",
    "+100 free-coins rewarded-ad button on main menu"
  ],
  "works": [
    "instant 2-second comprehension via single-input control",
    "fast 27-90 s best-of-3 round pacing",
    "clear hit-combo callouts (FIRST HIT, 2 HIT, 3 HIT) and impact flash",
    "clear silhouette unlock progression loop"
  ],
  "weak": [
    "one-dimensional vertical mash/timing with no lateral movement, dodge, or parry",
    "no stamina or anti-mash penalty",
    "no pin-count / kick-out / reversal drama at low health",
    "no online PvP or shareable friend-link matches",
    "rewarded-ad prompts on menu and post-match"
  ],
  "we_must_beat": [
    "multi-directional thumb moves (Jab, Lunge, Tuck, Retreat, Step, Flank) + Counter",
    "reads-vs-reflexes depth (133 ms Jab vs 300 ms Lunge + Parry)",
    "Grip stamina and Fumble/Slipped anti-mash punishment",
    "0:30 escalating phases + 1-flick Kick-out and Reverse-pin climax",
    "instant link-to-fight online Quick Match and Challenge-a-Friend with zero ads"
  ]
}
```
