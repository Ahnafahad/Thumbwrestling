# D4 · Fast and Slow Decisions

## Video & Method

- **Video analysed:** `videos/g4-EyNJhcQ8.mp4` — *Analysis: Playing, Fast and Slow* (Core-A Gaming, 15:39 / 939.2 s, 215.9 MB).
- **Reference docs checked:** [`00-GAME-BIBLE.md`](../00-GAME-BIBLE.md) (§4.3, §4.5, §8) and [`01-LOCAL-WORK-ORDER.md`](../01-LOCAL-WORK-ORDER.md) (§1.0, D4).
- **Method:**
  1. Extracted the full audio track (`audio.mp3`) and listened to all 15:39 in 1–2 minute segments.
  2. Sampled video frames across the full duration at 0.2 fps (`MediaResolution: "low"`) to check for on-screen reaction-time tables, frame-data overlays, or charts not spoken aloud.
- **Note on evidence:** Every timestamp (`mm:ss`) below refers to `g4-EyNJhcQ8.mp4`. **OBSERVED** facts are separated from **INTERPRETATION**. Where numeric reaction-time data is absent from the video, it is marked **not stated / not observable**.

---

## Key Thresholds & Concepts

### 1. Human Reaction-Time Thresholds & Reactable vs. Must-Read Cutoff
- **OBSERVED:** **Not stated / not observable.** Across the entire 15:39 audio and sampled frames, `g4-EyNJhcQ8.mp4` does **not** cite any human reaction-time numbers (in milliseconds or frames), nor does it define a numeric boundary between "reactable" and "unreactable / must-read" moves.
- **OBSERVED (On-screen charts):** The only data/conceptual diagram shown is Mihaly Csikszentmihalyi's Flow model (`12:55–13:35`, plotting `Challenge Level` vs. `Skill Level` across Anxiety, Arousal, Flow, Control, Boredom, Relaxation, Apathy, Worry).

### 2. System 1 vs. System 2 (Dual-Process Theory)
- **OBSERVED (`14:04–14:11`):** The video is explicitly based on Daniel Kahneman's *Thinking, Fast and Slow*.
- **OBSERVED — System 1 (`01:51–01:59`, `02:04–02:08`, `06:38–06:58`):**
  - Unconscious, effortless, automatic, fast ("autopilot" / "braindead").
  - Examples cited: shooting continuously in *Raiden* (`01:31–01:51`), "Flowchart Ken" (`00:19–00:42`), completing "bread and butter" (`02:04–02:08`), and `2 + 2 = 4` (`06:38–06:42`).
  - **Cannot be shut off easily (`06:48–06:58`):** Playing a fighting game with reversed buttons still triggers System 1 habits.
- **OBSERVED — System 2 (`02:10–02:35`, `02:55–03:04`, `03:26–03:49`, `06:12–06:37`):**
  - Conscious, calculating, effortful, slower, and "notoriously lazy" (`06:12–06:28`).
  - Handles deliberate resource/tactical decisions (e.g., when to use 3 limited bombs in *Raiden*, `02:10–02:23`), unfamiliar motor execution (learning Dragon Punch / 360° inputs, `03:26–03:49`), and self-control (`06:29–06:37`).
  - **Physiological cost (`02:55–03:04`):** Activating System 2 tenses muscles, raises heart rate and blood pressure, and dilates pupils.
  - **Error under time pressure (`04:42–04:47`, `07:00–07:08`):** Using slow System 2 under time pressure causes tenseness and higher input error.

### 3. Input Simplicity & Skill Automation
- **OBSERVED (`04:02–05:05`, `05:13–05:52`):**
  - Even skilled players choose simpler System 1 inputs (e.g., crouching heavy punch anti-air, `04:02–04:30`) over complex motion inputs under tight time pressure (`04:30–04:47`).
  - Repeated practice moves a complex action from System 2 into System 1 (`04:51–05:05`).
  - Games offering both simple and motion inputs (e.g., *Granblue Fantasy Versus*, `05:13–05:52`) see top players still use simple inputs when execution speed matters more than cooldown penalties (`05:33–05:52`).

### 4. Mental Stack & Selective Attention ("Invisible Gorilla")
- **OBSERVED (`07:15–08:16`):**
  - Citing the Selective Attention Test (counting basketball passes while a gorilla walks through the scene for 9 seconds, `07:16–07:45`): roughly half of viewers focused on counting miss the gorilla.
  - Applied to fighting games (`07:48–08:16`): when a player's System 2 attention is occupied by ground neutral, they can fail to anti-air an obvious jump-in ("the opponent's jumping attack acts as the invisible gorilla", `07:58–08:03`).

### 5. Defense, Patience & Ego Depletion
- **OBSERVED (`08:25–11:45`):**
  - Patient defense/blocking (`08:25–09:50`) forces the attacker to exert System 2 self-control rather than autopilot offense.
  - Citing Roy Baumeister's ego depletion (`09:51–10:20`, `11:00–11:45`): sustained System 2 self-control depletes mental energy (linked to blood glucose), making players more likely to make reckless decisions ("blocking with their face", `09:09–09:11`) or quit.

### 6. Flow State ("In the Zone")
- **OBSERVED (`11:57–13:41`):**
  - Citing Mihaly Csikszentmihalyi (`12:28–12:35`), Flow sits between mindless autopilot and exhausting System 2 (`11:57–12:15`).
  - Three stated conditions for Flow (`12:55–13:20`): (1) a clear goal, (2) skill–challenge balance (good matchmaking, `13:01–13:11`), and (3) immediate feedback (good netcode, `13:11–13:20`).

---

## Implications for Thumb War (§4.3 & §4.5)

### Jab (`4f S + 4f A = 8f = 133.3 ms` to end of active; `4f S = 66.7 ms` startup)
- **Bible claim (§4.3, §4.5):** "Not reactable (≈133 ms to active)" and "Jabs are too fast to react to and must be *read*."
- **Assessment from `g4-EyNJhcQ8.mp4`:**
  - **Numeric band:** **Cannot be verified** from `g4-EyNJhcQ8.mp4`, because the video states no human reaction-time thresholds in ms or frames.
  - **Conceptual fit (INTERPRETATION):** Having a fast, safe, low-commitment poke that forces the opponent to *predict* (read) rather than react aligns with the video's mental-stack / System 1–2 split. It occupies the defender's attention so slower threats can land (`07:48–08:16`).
  - **Minor precision note on §4.3 wording:** At 60 fps (`16.67 ms/f`), `4f S` is `66.7 ms` to *first* active frame, while `4f S + 4f A = 8f` (`133.3 ms`) is to the *end* of active frames.

### Lunge (`12f S + 6f A = 18f = 300 ms` total to end of active; `12f S = 200 ms` startup)
- **Bible claim (§4.3, §4.5):** "Reactable (300 ms total)" and "Lunges can be *reacted to* with a Counter. Feints bait Counters that whiff."
- **Assessment from `g4-EyNJhcQ8.mp4`:**
  - **Numeric band:** **Cannot be verified** from `g4-EyNJhcQ8.mp4` (no ms/frame reaction-time numbers are stated).
  - **Conceptual fit & cognitive-load caveat (INTERPRETATION):** Even if `200 ms` startup / `300 ms` total is reactable in isolation, the "invisible gorilla" finding (`07:15–08:16`) means **reactability is not fixed—it shrinks under System 2 load**. When a player is tracking Jab pressure, Grip, or feint-cancels (`§4.3`: up to 2 cancels in frames 1–3 of Jab/Step/Tuck, with `+3 S` on a cancelled-into Lunge), their attention is taxed and they are far more likely to miss the Lunge or misfire a Counter (`04:42–04:47`, `07:00–07:08`). Therefore, Lunge's `12f S` (`+3f` on feint cancel) needs an unmistakable visual/audio startup tell so recognition can become automatic (System 1) rather than deliberative (System 2).

### Counter Input & Execution Simplicity (§4.3)
- **INTERPRETATION:** `g4-EyNJhcQ8.mp4` (`04:02–05:52`) favors simple, low-friction inputs that can be executed by System 1 under time pressure. Thumb War's swipe-based move set is already simple, **except** that **Counter** shares the exact same swipe direction as normal attacks and is differentiated only by whether the opponent is currently in `S` or `A` (`§4.3`). Under time pressure (`04:42–04:47`), mistiming a Counter by a few frames will either fire a normal move or whiff Counter (`20f R`, vulnerable).

### Defense, Stall & Flow (§4.7, §4.8, §8–§10)
- **INTERPRETATION:** The video's warning about defensive stalling causing ego depletion and frustration (`08:25–11:45`) is already well addressed by Bible §4.7–4.8's 30-second clock, Sweaty Palms (`×1.5` Grip cost), Sudden Grip, and the Stall rule (3 Retreats without crossing center → Slip Warning). Flow conditions (`12:55–13:20`) also align with §8–10 (Coach onboarding, immediate `<100 ms` feedback, trophy-band matchmaking, rollback netcode).

---

## Bible Contradictions & Recommendations

1. **No direct factual contradictions** between `g4-EyNJhcQ8.mp4` and Bible §4.3, §4.5, or §8, because `g4-EyNJhcQ8.mp4` is a qualitative/psychological analysis of *Thinking, Fast and Slow* + Flow and **does not state numeric reaction-time thresholds**.
2. **Unverified numeric claims (flag for external source / playtesting):**
   - **§4.3 Jab (`≈133 ms` not reactable) & Lunge (`300 ms` reactable):** Not verified by `g4-EyNJhcQ8.mp4`.
   - **§8 AI reaction bands (`Lightning`: `190–240 ms`; `The Hustler`: `300–380 ms`):** Not verified by `g4-EyNJhcQ8.mp4`. (Note: Lightning's design—reacting to Lunges while being weak to Jab pressure and feints—*is* conceptually supported by the video's mental-stack / invisible-gorilla principle at `07:48–08:16`.)
3. **Recommendations:**
   - **R1 (External verification):** Verify the `133 ms` / `200 ms` / `300 ms` reactability boundary and §8 bot reaction bands (`190–240 ms`, `300–380 ms`) against human visual reaction-time literature or 120 fps phone playtest captures (Work Order #7), since `g4-EyNJhcQ8.mp4` provides no numeric thresholds.
   - **R2 (Lunge tell clarity):** Because System 2 load makes players blind to "obvious" attacks (`07:15–08:16`), ensure Lunge's `12f S` (and feint-cancelled Lunge's `15f S`) has a high-contrast silhouette + audio tell that trains into System 1 recognition.
   - **R3 (Counter feel check in playtests):** Monitor whether sharing the swipe gesture between Counter and normal forward moves causes unintended Counter whiffs (`20f` vulnerable) under time pressure (`04:42–04:47`).

```json
{
  "job": "D4",
  "video": "g4-EyNJhcQ8",
  "duration_s": 939.2,
  "thresholds_in_video": {
    "human_reaction_time_ms": null,
    "reactable_vs_must_read_cutoff_ms": null,
    "note": "Not stated / not observable in g4-EyNJhcQ8.mp4; video covers Kahneman System 1 vs System 2, Baumeister ego depletion, Selective Attention (Invisible Gorilla), and Csikszentmihalyi Flow."
  },
  "concepts": [
    { "name": "System 1 (fast, automatic, effortless)", "timestamps": ["01:51-01:59", "02:04-02:08", "06:38-06:58"] },
    { "name": "System 2 (slow, effortful, physiological load)", "timestamps": ["02:10-02:35", "02:55-03:04", "04:42-04:47", "06:12-06:37"] },
    { "name": "Simple inputs vs motion inputs under pressure", "timestamps": ["04:02-05:52"] },
    { "name": "Selective Attention / Mental Stack (Invisible Gorilla)", "timestamps": ["07:15-08:16"] },
    { "name": "Patient defense & Ego Depletion", "timestamps": ["08:25-11:45"] },
    { "name": "Flow State (clear goal, skill-challenge balance, immediate feedback)", "timestamps": ["11:57-13:41"] }
  ],
  "bible_verdicts": {
    "jab_133ms_to_end_of_active_67ms_startup": {
      "bible_ref": "4.3, 4.5",
      "numeric_band_verified": false,
      "conceptual_alignment": "aligned",
      "note": "Numeric threshold not stated in video; conceptually fits as a fast poke that occupies the defender's mental stack."
    },
    "lunge_300ms_total_200ms_startup": {
      "bible_ref": "4.3, 4.5",
      "numeric_band_verified": false,
      "conceptual_alignment": "aligned_with_caveat",
      "note": "Numeric threshold not stated in video; under System 2 load / feint chains, players can miss even slow threats unless the startup tell is unmistakable."
    },
    "ai_reaction_bands": {
      "bible_ref": "8",
      "numeric_band_verified": false,
      "conceptual_alignment": "aligned",
      "note": "190-240 ms (Lightning) and 300-380 ms (Hustler) are not verified by this video; Lightning being weak to Jab pressure and feints aligns with mental-stack overload."
    }
  },
  "contradictions": []
}
```
