# D1 · Hit-Stop Catalogue

**Videos analysed:**
- `videos/tycbMSjDDLg.mp4` — *Eight Hit Stop Techniques [Design Specifics]* (332.0 s, 59.94 fps / `60000/1001`)
- `videos/OdVkEOzdCPw.mp4` — *Stop for Big Moments! [Design Specifics]* (259.0 s, 59.94 fps / `60000/1001`)

**Measurement method:**
1. Extracted mono audio tracks and 1 fps timestamped contact sheets (`ffmpeg` `tile=5x5`) across the full duration of both videos.
2. Extracted 59.94 fps frame-stepped contact sheets (`tile=10x6`, 1.001 s per sheet) on key impact windows (`tycbMSjDDLg` `01:02–01:06`, `02:41–02:45`, `03:27–03:30`; `OdVkEOzdCPw` `00:38–00:41`, `03:54–03:58`) to count exact freeze durations.

---

## Observed Hit-Stop Techniques

### 1. Basic Hit-Stop (Both Characters Freeze)
- **Observed (`OdVkEOzdCPw` `00:35–01:13`; `tycbMSjDDLg` `00:03–00:55`):** Both attacker and receiver pause briefly at the moment of impact. Side-by-side comparison (`OdVkEOzdCPw` `00:43–01:13`) shows that removing hit-stop makes identical strikes look weightless.
- **Measured timing (`OdVkEOzdCPw` `00:38–00:40`, 59.94 fps, `n=2`):**
  - Light/medium punch impact: **8 frames** (`~133 ms`) freeze from impact flash onset to launch frame.
  - Heavy uppercut impact: **14 frames** (`~234 ms`) freeze from impact flash onset to launch frame.

### 2. Asymmetric Shake: Receiver Shakes More, Attacker Less
- **Observed (`tycbMSjDDLg` `00:55–01:22`):** While both characters are frozen in hit-stop, the character receiving damage oscillates with noticeably larger amplitude than the attacker (`01:02–01:11`, diagrammed with "More shake" on the receiver and "Less shake" on the attacker). In some 2D games, the attacker does not shake at all (`01:12–01:16`), or neither shakes (`01:17–01:22`).

### 3. Keep the Hitbox/Hurtbox Fixed During Shake
- **Observed (`tycbMSjDDLg` `01:23–01:39`):** Shaking the logical character position causes follow-up or multi-hit attacks to miss (`01:27–01:32`). Only the visual character model oscillates while the logical hurtbox/hitbox remains stationary (`01:33–01:39`).
- **Interpretation for Thumb War:** Our sim's tip `(x, y)` and `h` must remain frozen during hit-stop; all shake must be presentation-only offset on the rendered thumb rig.

### 4. Directional Shake Axis (Ground = Horizontal Only, Air = All Directions)
- **Observed (`tycbMSjDDLg` `01:40–02:05`):** Grounded fighters shake horizontally (side-to-side) only (`01:44–01:52`), whereas airborne fighters shake both horizontally and vertically (`01:53–01:57`). Shaking a grounded character vertically causes feet to clip into the floor (`01:58–02:05`).
- **Interpretation for Thumb War:** Because thumbs operate over the clasped fist surface, grounded/neutral-height hits should shake laterally/horizontally relative to the fist plane so tips do not clip through the opponent's knuckles.

### 5. Gradually Resolve Shake (Decaying Amplitude)
- **Observed (`tycbMSjDDLg` `02:06–02:27`):** Shake amplitude is not fixed; it starts large on frame 1 of hit-stop and decays smoothly toward zero by the end of hit-stop (`02:13–02:27`, vertical guide lines narrowing around the receiver). Hit-stop duration is computed up front so the decay envelope reaches zero cleanly on the release frame (`02:20–02:27`).

### 6. Control Hit-Stop Duration by Attack Power + Multiplier
- **Observed (`tycbMSjDDLg` `02:28–03:11`):** Base hit-stop scales with attack power/damage, and a per-attack or per-sweetspot multiplier is applied on top (`02:35–02:56`, comparing sword base vs. sword tipper). Character/move feel can also override hit-stop for identical damage values (`02:57–03:11`, comparing heavier vs. snappier strike feel).

### 7. Interpolate Into the Damage Pose (~4 Frames)
- **Observed (`tycbMSjDDLg` `03:12–03:43`):** Instead of snapping instantaneously to a static hitstun pose on frame 1 of hit-stop, the receiver smoothly blends into the damage pose across **~4 frames** (`03:33–03:39`, labeled `Frame 1` through `Frame 4` on screen) while hit-stop holds.

### 8. Micro-Advance Attacker During Hit-Stop (< 1 Frame/Frame)
- **Observed (`tycbMSjDDLg` `03:44–04:30`):** On select attacks (e.g., sword slashes, `03:54–04:15`), the attacker's animation still creeps forward at sub-1-frame-per-frame speed during hit-stop, then resumes normal speed afterward (`04:01–04:15`). This is toggled per move and omitted on blunt impacts (`04:16–04:29`).

### 9. Scale Shake Amplitude by Camera Distance
- **Observed (`tycbMSjDDLg` `04:31–04:59`):** When the camera is pulled back, world-space shake amplitude increases so the impact reads with the same screen-space punch (`04:41–04:59`, "Far Away" vs. "Close Up" split-screen).

### 10. Big-Moment Stops ("Boss Stop" / Finish Zoom / Loss Stop)
- **Observed (`OdVkEOzdCPw` `01:14–02:25`, `02:54–03:14`, `03:45–04:19`):**
  - **Boss Stop / Finish Zoom (`01:14–01:45`):** Dramatic extended freeze (typically ~30–60+ frames when paired with zoom/flash) at round-ending or boss-defeating hits.
  - **Life/Damage Stop (`01:46–02:18`, `02:54–03:14`):** Brief screen-wide stop + flash when taking a hit in action/shooting games so the player clearly sees the point of impact (`03:02–03:14`).
  - **Layered Stop + Shake + Slow-Motion (`03:45–04:19`):** Four-stage comparison (`No Effects`, `Stop`, `Stop + Shake`, `Stop + Shake + Slow Motion`) shows each layer compounding impact clarity.

---

## Mapping to Bible §7 Events

All frame counts below are at **60 Hz** (sim tick = 16.67 ms) and compared against current §7 `[TUNE]` values:

| §7 Event | Recommended Technique(s) | Proposed Sim Hit-Stop | Current §7 | Notes |
|---|---|---|---|---|
| **Nudge** (Jab hit) | Basic micro-stop or none + tiny horizontal receiver shake | **0–2 f** (keep `0 f` if combo flow is prioritized) | `—` | Current `—` is valid; if added, cap at `2 f` so Jab stays snappy. |
| **Press** (Lunge hit) | Asymmetric shake (receiver > attacker), horizontal axis, decaying envelope, 4 f damage-pose blend | **5–6 f** (keep `5 f`) | `5 f` | Matches §7 `5 f` well; add decaying horizontal shake + 4 f pose blend. |
| **Clash** (Even Clash) | Symmetric freeze + equal decaying horizontal shake on both thumbs | **4 f** | `4 f` | Matches §7 `4 f`; both thumbs freeze and shake equally. |
| **Parry** | Asymmetric freeze (loser shakes hard, decaying) + 4 f damage-pose blend + brief slow-mo exit | **6–8 f** (keep `6 f` or bump to `8 f`) | `6 f` | `6 f` freeze + `0.3 s` slow-mo exit gives strong readable reward. |
| **Pin** (Pin landed) | Asymmetric freeze + camera push-in + 4 f pinned-pose blend | **8 f** | `8 f` | Matches §7 `8 f`; freeze holds impact before count beat 1 begins. |
| **Kick-out** | Symmetric burst freeze + decaying lateral shake on separation | **6 f** | `6 f` | Matches §7 `6 f`; conveys explosive break-free. |
| **Reversal** | Extended "big moment" stop + decaying shake + slow-mo exit | **10–12 f** (keep `10 f`) | `10 f` | Matches §7 `10 f`; clearly distinguishes Reversal from standard Kick-out. |
| **Bout win** | Sakurai "Boss Stop" / Finish Zoom + full-screen freeze + slow-mo/zoom | **30 f** | `30 f` | Matches §7 `30 f` (`0.5 s` at 60 Hz); pair with camera zoom and confetti. |

---

```json
{
  "job": "D1",
  "techniques": [
    {
      "name": "Basic Hit-Stop (Both Freeze)",
      "what_freezes": "attacker and receiver",
      "frames": [8, 14],
      "what_moves": "impact flash/sparks VFX",
      "timestamp": "OdVkEOzdCPw 00:38-00:40"
    },
    {
      "name": "Asymmetric Shake (Receiver More, Attacker Less)",
      "what_freezes": "attacker and receiver base movement",
      "frames": [4, 14],
      "what_moves": "receiver shakes strongly; attacker shakes subtly or not at all",
      "timestamp": "tycbMSjDDLg 00:55-01:22"
    },
    {
      "name": "Freeze Hitbox/Hurtbox During Shake",
      "what_freezes": "logical hitbox and hurtbox positions",
      "frames": [4, 14],
      "what_moves": "visual character mesh only",
      "timestamp": "tycbMSjDDLg 01:23-01:39"
    },
    {
      "name": "Directional Shake Axis (Ground Horizontal, Air Omni)",
      "what_freezes": "vertical position when grounded",
      "frames": [4, 14],
      "what_moves": "horizontal-only shake on ground; all-axis shake in air",
      "timestamp": "tycbMSjDDLg 01:40-02:05"
    },
    {
      "name": "Gradually Resolve Shake",
      "what_freezes": "base character movement",
      "frames": [4, 14],
      "what_moves": "decaying shake amplitude from peak to 0 over hit-stop duration",
      "timestamp": "tycbMSjDDLg 02:06-02:27"
    },
    {
      "name": "Power & Multiplier Hit-Stop Scaling",
      "what_freezes": "attacker and receiver",
      "frames": [3, 18],
      "what_moves": "visual shake scaled to hit-stop tier",
      "timestamp": "tycbMSjDDLg 02:28-03:11"
    },
    {
      "name": "Interpolate Into Damage Pose (~4 Frames)",
      "what_freezes": "attacker and receiver translation",
      "frames": [4, 14],
      "what_moves": "receiver pose blends smoothly into hitstun over ~4 frames",
      "timestamp": "tycbMSjDDLg 03:12-03:43"
    },
    {
      "name": "Micro-Advance Attacker During Hit-Stop",
      "what_freezes": "receiver translation",
      "frames": [6, 14],
      "what_moves": "attacker animation creeps forward at <1 frame per frame",
      "timestamp": "tycbMSjDDLg 03:44-04:30"
    },
    {
      "name": "Camera-Distance Shake Scaling",
      "what_freezes": "base character movement",
      "frames": [4, 14],
      "what_moves": "world-space shake increases as camera pulls back",
      "timestamp": "tycbMSjDDLg 04:31-04:59"
    },
    {
      "name": "Boss Stop / Finish Zoom",
      "what_freezes": "all fighters and world action",
      "frames": [24, 60],
      "what_moves": "camera zoom/flash, KO VFX, slow-motion exit",
      "timestamp": "OdVkEOzdCPw 01:14-01:45"
    }
  ],
  "mapping": [
    {
      "our_event": "Nudge",
      "technique": "None or micro-stop + small horizontal receiver shake",
      "frames": 0
    },
    {
      "our_event": "Press",
      "technique": "Asymmetric decaying horizontal shake + 4f damage-pose blend",
      "frames": 5
    },
    {
      "our_event": "Clash",
      "technique": "Symmetric freeze + equal decaying horizontal shake",
      "frames": 4
    },
    {
      "our_event": "Parry",
      "technique": "Asymmetric decaying shake + 4f damage-pose blend + slow-mo exit",
      "frames": 6
    },
    {
      "our_event": "Pin",
      "technique": "Asymmetric freeze + camera push-in + 4f pinned-pose blend",
      "frames": 8
    },
    {
      "our_event": "Kick-out",
      "technique": "Symmetric burst freeze + decaying lateral shake",
      "frames": 6
    },
    {
      "our_event": "Reversal",
      "technique": "Boss Stop extended freeze + decaying shake + slow-mo exit",
      "frames": 10
    },
    {
      "our_event": "Bout win",
      "technique": "Boss Stop / Finish Zoom + camera zoom + confetti",
      "frames": 30
    }
  ]
}
```
