# C2 · Stamina System

**Reference videos:**
- `DKz3ohcCfSI.mp4` — 1080×1920, **30.00 fps** (33.33 ms/frame), 00:47.16
- `DMaOtKrPbAA.mp4` — 3840×2160, **59.94 fps** (16.68 ms/frame), 16:27.38

**Measurement method:** Audio tracks were extracted to locate stamina explanations (`DKz3ohcCfSI.mp4` `00:00–00:46`; `DMaOtKrPbAA.mp4` `14:07–14:25`). Targeted 5 fps contact sheets (`200 ms/tile`) were extracted over the depletion and lockout windows (`DKz3ohcCfSI.mp4` `00:03–00:14`; `DMaOtKrPbAA.mp4` `14:21–14:27`) to measure lockout duration and HUD state transitions.

---

## 1. Drains & Refill

### OBSERVED
- **Actions that drain stamina:**
  - **Weaves / dodges (`DKz3ohcCfSI.mp4` `00:00–00:06`):** Four consecutive weaves/dodges drain a full stamina/reversal ring to empty (`00:03.8–00:05.5`, `n=1` sequence of 4 weaves; ~25% per dodge).
  - **Reversals (`DMaOtKrPbAA.mp4` `14:07–14:16`):** Performing reversals drains the stamina meter (`14:14–14:16`). Exact numeric drain per reversal is **not observable** because the controller overlay covers the bottom HUD (`DMaOtKrPbAA.mp4` `14:05–14:26`).
  - **Sprinting / running:** Implied to require stamina (`DKz3ohcCfSI.mp4` `00:10`: *"you can't run and you cannot reverse"* when depleted); exact drain rate is **not observable**.
- **Refill / regeneration:**
  - Stamina recovers passively after depletion, clearing the empty lockout after **4.2–6.0 s** (`n=2`: `~4.2 s` in `DMaOtKrPbAA.mp4` `14:21.8–14:26.0`; `~5.8–6.0 s` in `DKz3ohcCfSI.mp4` `00:06.4–00:12.2`).
  - Exact numeric regeneration rate (`%/s`) during normal play is **not observable** due to HUD cropping (`DKz3ohcCfSI.mp4`) and controller overlay (`DMaOtKrPbAA.mp4`).

### INTERPRETATION
- Tying defensive actions (reversals and dodges) to the same stamina pool as offensive movement creates a hard resource budget: players can execute ~4 consecutive defensive weaves before hitting empty.

---

## 2. Empty State & Lockout

### OBSERVED
- **Lockout duration:** **4.2–6.0 s** (`n=2`):
  - `DMaOtKrPbAA.mp4` (`14:21.8–14:26.0`, 59.94 fps): purple ring appears at `14:21.8` and clears at `14:26.0` (**4.2 s**).
  - `DKz3ohcCfSI.mp4` (`00:06.4–00:12.2`, 30.00 fps): purple ring appears at `00:06.4` and clears by `00:12.4` (**5.8–6.0 s**).
- **Disabled actions while empty:**
  - **Reversals** (`DMaOtKrPbAA.mp4` `14:19–14:24`; `DKz3ohcCfSI.mp4` `00:10`).
  - **Running / sprinting** (`DKz3ohcCfSI.mp4` `00:10`).
  - **Consecutive weaving / dodging** (`DKz3ohcCfSI.mp4` `00:05–00:12`).
- **Visual indicator:**
  - **Approaching empty:** A shrinking **yellow/gold circular arc** above the character's head (`DKz3ohcCfSI.mp4` `00:03.6–00:05.0`).
  - **Depleted / locked out:** Switches to a **purple circular ring** above the character's head that ticks down radially until recovery completes (`DKz3ohcCfSI.mp4` `00:06.4–00:12.2`; `DMaOtKrPbAA.mp4` `14:21.8–14:26.0`).

---

## 3. Anti-Spam Rules & Implications for Thumb War (§4.8)

### OBSERVED
- **Anti-spam enforcement (`DKz3ohcCfSI.mp4` `00:22–00:46`):**
  - Spamming reversals or dodges drains stamina into the purple lockout, forcing the player to *"take the bump"* (`00:28`) and absorb offense without a reversal escape.
  - Because reversals and dodges share the stamina cost, players cannot alternate dodge-spam and reverse-spam indefinitely.

### INTERPRETATION
- **Validation of Thumb War §4.8 (`Grip` & `Slipped`):**
  - Our **Slipped** state (0 Grip → 60 f = 1.0 s lockout, only Tuck allowed, first 30 f vulnerable) mirrors the same anti-spam principle scaled to a 30-second bout (`1.0 s` vs `4.2–6.0 s` in a multi-minute wrestling match).
  - Using a **purple** depleted indicator (bible §7: *"purple Grip bar"*) and a diegetic cue near the thumb matches the observed head-anchored ring so players do not need to look away from the action.
  - **Recommendation:** Ensure **Counter** and **Flank/Step** costs in §4.3 cannot be spammed 4+ times for free; our current 10–12 Grip cost (~8–10 actions from 100 Grip, or 5–6 in Sweaty Palms) is slightly more forgiving than 2K26's 4-weave cap and fits a 30 s clock well.

---

```json
{
  "job": "C2",
  "drains": [
    { "action": "weave / dodge", "amount": "~25% per dodge (4 consecutive weaves drain full meter to lockout, n=1)" },
    { "action": "reversal", "amount": "not observable (HUD covered; drains stamina meter on use)" },
    { "action": "running / sprinting", "amount": "not observable (disabled when stamina empty)" }
  ],
  "regen": "passive recovery clears empty lockout in 4.2-6.0 s (n=2); exact %/s regen rate not observable",
  "empty_state": {
    "duration_s": 5.1,
    "disabled": ["reversals", "running / sprinting", "consecutive weaving / dodging"],
    "visual": "yellow/gold shrinking arc near empty -> purple circular radial countdown ring above character head"
  },
  "anti_spam": "reversals and dodges share the stamina pool; spamming either drains to empty and triggers a 4.2-6.0 s purple lockout where reversals and sprinting are disabled"
}
```
