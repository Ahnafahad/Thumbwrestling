# D2 · Attack Animation Anatomy

**Video analysed:**
- `videos/LewXWM7HDd8.mp4` — *Breaking Down Attack Animations [Animation]* (214.0 s, 59.94 fps / `60000/1001`)

**Measurement method:**
1. Extracted mono audio track and 1 fps timestamped contact sheets (`ffmpeg` `tile=5x5`) across the full 3m 34s video.
2. Extracted a full-resolution PNG of the 60 fps Inkling frame-data table (`02:55`) and 59.94 fps frame-stepped strips (`tile=10x6`) of the Link attack breakdown (`01:48–01:54`).

---

## Proportions

**Observed (`00:20–00:25`, `02:55–03:18`):**
Attack animations are structured into four phases: **Standby** (idle), **Lead-In** (anticipation/startup), **Attack** (active hit window), and **Follow-Through** (recovery).

In the 60 fps design specification table shown on screen (`02:55–02:58`, `n=8` ground/smash attacks):
- **Light attacks (Jab 1–3):** Hitbox starts frames `2–3` (startup `1–2 f`), ends frames `4–5` (active `3 f`), total/cancel frames `20–30 f` (recovery `15–26 f`). Proportions: **~7–10% startup / 10–15% active / 75–83% recovery**.
- **Tilts & Dash Attack:** Hitbox starts frames `5–10` (startup `4–9 f`), ends frames `7–15` (active `3–7 f`), total/cancel frames `32–37 f` (recovery `22–25 f`). Proportions: **~13–24% startup / 9–19% active / 59–78% recovery**.
- **Heavy attack (Forward Smash):** Hitbox starts frame `16` (startup `15 f`), ends frame `18` (active `3 f`), total/cancel frame `52 f` (recovery `34 f`). Proportions: **~29% startup / 6% active / 65% recovery**.

**Representative balanced ratio:** Roughly **20% anticipation / 15% active / 65% recovery** (`0.20 / 0.15 / 0.65`), shifting toward shorter startup (`~10–25%`) on fast pokes and longer startup (`~30%`) on heavy finishers. *(Note: the Link animation playback at `01:48–01:54` is slowed down for visual demonstration, so exact 60 fps proportions come from the `02:55` design table.)*

---

## Anticipation & power

**Observed (`00:50–01:28`):**
- **Frame-1 snap to Lead-In (`01:02–01:13`):** Attacks jump immediately on frame 1 from Standby into a large, unmistakable anticipation pose rather than smoothly blending in.
- **Dual purpose (`01:14–01:26`):**
  1. Gives the attacker instant visual confirmation that their input registered.
  2. Gives the defender a clear, readable tell to dodge or counter.
- **Power communication (`02:55` table):** Heavy moves allocate substantially more startup frames (`15 f` for Forward Smash vs. `2 f` for Jab 1) and larger wind-up displacement, directly linking anticipation duration and silhouette size to perceived impact.

---

## Smears & pose tricks

**Observed (`01:28–02:35`):**
- **Firm Attack pose + Hit-Stop (`01:28–01:50`):** The Attack phase centers on one crisp, readable peak pose where the hitbox is active (plus a couple of frames before/after). Hit-stop freezes this pose on contact (`01:36–01:40`) so the strike reads clearly.
- **Follow-Through hang & silhouette contrast (`01:50–02:13`):** After active frames end, the pose hangs briefly before returning to Standby and is deliberately kept **visually distinct from Standby as long as possible** (`01:53–02:02`) to telegraph the punishable opening.
- **Cancel frames (`02:13–02:35`):** The tail of Follow-Through is marked as cancelable into movement, jump, or another attack (`02:13–02:27`). Without cancel frames, characters feel rigid or heavy because control is locked until full return to Standby (`02:27–02:35`).
- **Smears:** Explicit 2D smear-frame theory is **not observable** as a named topic in this video (though weapon/limb motion arcs appear in gameplay clips at `01:35–01:45` and `02:23`).

---

## Proposed Jab/Lunge splits

Evaluating Bible §4.3 (`60 Hz` tick = `16.67 ms`) against `LewXWM7HDd8`:

1. **Jab (fast, unreactable poke):**
   - **Split:** `Startup = 4 f` (67 ms) · `Active = 4 f` (67 ms) · `Recovery = 8 f` whiff / `6 f` hit (133 ms / 100 ms).
   - **Proportions:** `25% / 25% / 50%` on whiff (`16 f` total); `29% / 29% / 43%` on hit (`14 f` total).
   - **Why it fits:** `S+A = 8 f` (133 ms) stays well below human reaction time, matching §4.3's read-only role while giving a crisp 4-frame snap wind-up and safe whiff recovery.

2. **Lunge (heavy, reactable commitment):**
   - **Split:** `Startup = 12 f` (200 ms) · `Active = 6 f` (100 ms) · `Recovery = 22 f` whiff / `14 f` hit (367 ms / 233 ms).
   - **Proportions:** `30% / 15% / 55%` on whiff (`40 f` total); `37.5% / 19% / 44%` on hit (`32 f` total).
   - **Why it fits:** `30% / 15% / 55%` aligns closely with `LewXWM7HDd8`'s heavy/tilt band (`02:55` table), gives defenders `200 ms` startup (`300 ms` through active) to react with Counter or Tuck, and leaves a long, distinct Follow-Through pose on whiff for Pin punishes.

---

## §4.3 changes

1. **Clarify Lunge timing wording in §4.3 Notes:**
   - **Current:** `"Reactable (300 ms total)."`
   - **Proposed:** `"Reactable (200 ms startup, 300 ms through active; 667 ms total on whiff)."`
   - **Why:** `12 + 6 = 18 f` (`300 ms`) is `Startup + Active`, not the total move duration (`40 f = 667 ms` on whiff).

2. **Mandate Frame-1 Snap to Anticipation Pose (no ease-in blend):**
   - **Current:** §4.3 lists `S` frames without specifying transition behavior from Neutral.
   - **Proposed:** Add rule: `"Startup frame 1 snaps immediately to the anticipation pose (no blend-in from Neutral)."`
   - **Why:** `LewXWM7HDd8` (`01:02–01:26`) shows smooth blend-in wastes precious startup frames and weakens both input confirmation and opponent dodge tells.

3. **Add Cancelable Tail Frames on Hit Recovery (Follow-Through):**
   - **Current:** §4.3 specifies fixed recovery (`R = 8/6` Jab, `22/14` Lunge) with no late-recovery cancel window.
   - **Proposed:** Keep **whiff** recovery fully uncancelable (distinct exposed follow-through pose), but mark the **last 2–4 f of hit recovery** (e.g., last 2 f of Jab hit `R=6`, last 4 f of Lunge hit `R=14`) cancelable into Step, Tuck, or Jab.
   - **Why:** `LewXWM7HDd8` (`02:13–02:35`) demonstrates that cancelable late follow-through frames prevent rigid, sluggish feel without reducing whiff punishability.

---

```json
{
  "job": "D2",
  "proportions": {
    "anticipation": 0.2,
    "active": 0.15,
    "recovery": 0.65
  },
  "jab_frames": {
    "startup": 4,
    "active": 4,
    "recovery": 8
  },
  "lunge_frames": {
    "startup": 12,
    "active": 6,
    "recovery": 22
  },
  "section_4_3_changes": [
    {
      "field": "Lunge.Notes",
      "current": "Reactable (300 ms total).",
      "proposed": "Reactable (200 ms startup, 300 ms through active; 667 ms total on whiff).",
      "why": "300 ms (18 f) is Startup + Active, not total move duration (40 f = 667 ms on whiff)."
    },
    {
      "field": "Startup.Transition",
      "current": "Unspecified blend from Neutral into Startup.",
      "proposed": "Frame 1 of Startup snaps immediately to the anticipation pose (no ease-in blend).",
      "why": "LewXWM7HDd8 (01:02-01:26) shows instant pose snapping gives immediate input feedback and a readable opponent tell."
    },
    {
      "field": "Recovery.CancelWindow",
      "current": "Fixed recovery (Jab R=8/6, Lunge R=22/14) with no late-recovery cancels.",
      "proposed": "Keep whiff recovery uncancelable; allow last 2-4 f of hit recovery to cancel into Step/Tuck/Jab.",
      "why": "LewXWM7HDd8 (02:13-02:35) shows cancelable follow-through tails prevent rigid feel while preserving whiff punishment."
    }
  ]
}
```
