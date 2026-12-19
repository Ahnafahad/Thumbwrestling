# D3 · Juice Checklist

**Video analysed:**
- `videos/Fy0aCDmgnxg.mp4` — *Juice it or lose it — a talk by Martin Jonasson & Petri Purho* (Nordic Game 2012, 937.5 s / `15:37`, 29.97 fps, 1280×720).

## Video & Method

1. **Audio extraction & full-talk transcription:** Extracted the full audio track into three MP3 segments (`00:00–05:00`, `05:00–10:00`, `10:00–15:37`) using `ffmpeg` and listened to the entire 15:37 talk with timestamped speech logging.
2. **Targeted visual frame inspection:** Extracted 14 key demonstration frames (`02:23`, `03:54`, `04:45`, `05:25`, `06:00`, `06:55`, `07:35`, `08:15`, `10:45`, `11:18`, `11:55`, `12:25`, `13:30`, `14:40`) using `ffmpeg` to verify on-screen UI toggle labels, equations, and visual effects.
3. **Evidence discipline:** All timestamps (`mm:ss`) and technique descriptions below distinguish **OBSERVED** facts from **INTERPRETATION** for Thumb War (`00-GAME-BIBLE.md`). Game-specific rules, copyrighted characters/logos, and music are not reproduced; only mechanics and presentation principles are documented.

---

## Juice Techniques Catalogue

Listed in chronological order as demonstrated in the talk (`00:00–15:37`):

| # | Technique | Timestamp | Observed in Video | Applies to Thumb War? | Where in Bible / Game | Rank |
|---|---|---|---|---|---|---|
| 1 | **Distinct color coding** | `02:19–02:32` | **OBSERVED:** Replaced monochrome brown blocks/paddle/ball with distinct colors so good guys, bad guys, and objects are immediately readable (`02:23`). | Yes | §6.3 (team rim-light: teal vs coral), §12.2 | 0 |
| 2 | **Exponential smoothing (`x += (target - x) * 0.1`)** | `02:43–04:16` | **OBSERVED:** Presented as a universal one-line easing formula (`03:54`) that starts fast and slows down as it approaches target. | Yes | §6.2 Dynamic camera follow, §12.4 thumb return-to-neutral, §9 HUD | 8 |
| 3 | **Linear entrance tweening** | `04:20–04:34` | **OBSERVED:** Blocks drop into place on level reset using linear position interpolation instead of popping in instantaneously. | Yes | §9 chant intro / round reset, §10 coaching bar | 0 |
| 4 | **Ease-out (slow-down) tweening** | `04:35–04:48` | **OBSERVED:** Blocks decelerate smoothly into their final positions (`04:45`). | Yes | §6.2 camera push-in, §9 UI panels | 0 |
| 5 | **Overshoot (back-out) easing** | `04:48–04:58` | **OBSERVED:** Blocks travel slightly past their target position and settle back. | Yes | §9 result/win banners, §4.6 Pin ring snap | 0 |
| 6 | **Bounce easing** | `05:00–05:06` | **OBSERVED:** Blocks bounce at the end of their entrance tween. | Yes | §9 Trophy Road / Coin popups (use sparingly in fight) | 0 |
| 7 | **Tweening rotation & scale** | `05:07–05:19` | **OBSERVED:** Applied easing to rotation and scale in addition to position during block spawn. | Yes | §9 match intro / cosmetic unlock reveals | 0 |
| 8 | **Staggered / random delay on tweens** | `05:19–05:34` | **OBSERVED:** Added a small random delay per block so elements cascade in organically rather than moving in robotic unison (`05:25`). | Yes | §9 pre-bout chant / result breakdown | 0 |
| 9 | **Velocity / offset squash & stretch on player actor** | `05:35–06:12` | **OBSERVED:** Paddle scales X/Y dynamically based on offset from the pointer (`06:00`), making movement feel elastic. | Yes | §4.3 Lunge/Flank/Jab presentation, §12.4 procedural thumb rig | 5 |
| 10 | **Hit-scale pop on projectile/actor** | `06:13–06:26` | **OBSERVED:** Ball scales up on collision and eases back down to normal size. | Yes | §7 Jab Nudge, Lunge Press, Even Clash (target/attacker scale pop) | 4 |
| 11 | **Velocity-aligned rotation** | `06:27–06:38` | **OBSERVED:** Ball rotates toward its direction of travel (noted as subtle/almost invisible on a small square). | No (marginal) | §4.2 facing vector already drives IK orientation (§12.4) | 0 |
| 12 | **Velocity-based stretch** | `06:39–06:51` | **OBSERVED:** Ball stretches along its velocity vector (`06:55`); speakers note it reads best with gravity or round shapes. | Yes | §4.3 Lunge & Flank active frames (subtle stretch along reach vector) | 0 |
| 13 | **Impact wobble (oscillating stretch)** | `06:52–06:58` | **OBSERVED:** Ball wobbles briefly after every impact before settling. | Yes | §7 Lunge Press (`squash on target thumb`), §4.4 Staggered/Slipped | 0 |
| 14 | **Hit-flash (white flash on impact)** | `06:59–07:12` | **OBSERVED:** Ball flashes solid white on collision and fades back to its base color. | Yes | §7 Even Clash (`white flash at contact`), Parry, Lunge Press | 3 |
| 15 | **Global / neighbor scale pulse on hit** | `07:13–07:31` | **OBSERVED:** Every remaining block performs a small scale tween whenever any block is hit, making the whole board react. | Yes | §12.1 arena ring ropes / turnbuckles subtly pulsing on heavy hits | 0 |
| 16 | **Bouncy arena walls / lines** | `07:32–07:45` | **OBSERVED:** Arena boundary lines flex/bounce outward when struck (`07:35`). | Yes | §7 / §12.1 miniature wrestling ring ropes flexing on Clash, Parry, or Kick-out | 0 |
| 17 | **Audio-driven physicality (Swink demo)** | `07:46–08:30` | **OBSERVED:** Two circles passing through each other (`08:15`) appear to physically bounce off one another once a collision SFX is added, with zero change to animation. | Yes | §7 Audio identity (reinforces contact when tips are small on mobile screens) | 0 |
| 18 | **Layered event-specific SFX** | `08:31–09:15` | **OBSERVED:** Distinct SFX added for wall bounce (`08:40`), block break (`08:48`), and paddle hit (`09:08`). | Yes | §7 (`thud`, `grunt`, `knuckle-crack`, `rope-twang`, announcer) | 1 |
| 19 | **Background music** | `09:16–09:31` | **OBSERVED:** Adding music immediately shifts the feel from a tech demo to a complete game. | Yes | §9 Settings (music volume), §12.1 Title Bout atmosphere | 10 |
| 20 | **Impact smoke puff particles** | `09:56–10:25` | **OBSERVED:** Small smoke puff spawns at each ball collision point. | Yes | §7 Jab Nudge (`4 sparks`), Even Clash, Parry | 6 |
| 21 | **Fade-out tween on destruction** | `10:28–10:40` | **OBSERVED:** Hit blocks tween away smoothly instead of vanishing abruptly. | No | Not directly applicable (thumbs are not destroyed; Grip chunks/VFX can fade) | 0 |
| 22 | **Gravity / fall-away on destruction** | `10:41–10:47` | **OBSERVED:** Destroyed blocks fall downward off-screen (`BLOCK GRAVITY` toggle at `11:55`). | Yes | §7 Lunge Press (`Grip chunk flies off`), sweat-drops on Slipped | 0 |
| 23 | **Push impulse & spin on debris** | `10:48–10:56` | **OBSERVED:** Impact imparts directional velocity (`BLOCK PUSH`) and angular spin (`BLOCK ROTATE`) to falling blocks (`10:45`). | Yes | §7 Grip chunks / sparks flying away from impact vector | 0 |
| 24 | **Depth darkening on inactive debris** | `10:57–11:09` | **OBSERVED:** Falling blocks darken (`BLOCK DARKEN`) so they do not visually blend with active foreground blocks. | Yes | §6.3 Readability (keep VFX/debris lower contrast than active thumbs & pin ring) | 0 |
| 25 | **Shatter + temporary slow-motion** | `11:10–11:30` | **OBSERVED:** Blocks shatter into fragments (`BLOCK SHATTER`, `11:18`), showcased using temporary slow-motion (`11:16`). | Yes | §7 Parry (`slow-mo 0.3 s`), Reversal (`freeze + slow-mo`), §4.6 Grit | 7 |
| 26 | **Destruction debris particles** | `11:32–11:40` | **OBSERVED:** Additional burst particles spawned on block shatter (`PARTICLE BLOCK SHATTER`). | Yes | §7 Kick-out (`burst`), Parry | 0 |
| 27 | **Celebratory / paddle hit particles (confetti)** | `11:41–11:50` | **OBSERVED:** Confetti-like particles spray from the paddle on hit (`PARTICLE PADDLE COLLISION`). | Yes | §7 Bout won (`confetti`) | 0 |
| 28 | **Motion trail** | `11:51–12:03` | **OBSERVED:** Continuous line drawn behind the ball's recent positions (`BALL TRAIL`, `11:55`). | Yes | §11.4 (`impact trails (2)` cosmetic), §9 (`show input trail`), §4.3 Lunge/Flank | 9 |
| 29 | **Screen shake** | `12:04–12:43` | **OBSERVED:** Mild camera shake turns a "tennis ball" into a "comet" (`12:25`); heavy "freight train" shake (`12:31`) demonstrates why restraint is needed. | Yes | §7 (`trauma 0.4` Lunge Press, `0.35` Clash, `0.7` Parry), §6.2 | 2 |
| 30 | **Googly eyes + blinking + tracking** | `12:50–13:24` | **OBSERVED:** Adding eyes (`13:30`), disabling them briefly to blink, and orienting pupils toward the ball ("Kyle Gabler trick"). | No (adapted) | §11.4 masks/cosmetics (not literal googly eyes per §12.1 Inked Comic tone) | 0 |
| 31 | **Reactive facial expression & exaggerated scale** | `13:25–14:00` | **OBSERVED:** Mouth Y-scale smiles on hit and frowns when ball is far away (`13:30`); enlarging eyes amplifies personality. | No (adapted) | §7 Slipped (`wobble` + sweat), §12.4 `grip_tense`/`celebrate`/`defeat` poses | 0 |

*(Note: At `14:22–15:05`, the speakers enable all effects simultaneously, demonstrating how small effects compound—and joking at `15:03` that stacking everything unbudgeted "murdered the frame rate.")*

---

## Top 10 for Thumb War

Ranked by expected game-feel impact per engineering/performance cost for a 60 fps mobile-first fighting game:

1. **Layered event-specific SFX (`08:31–09:15`)** — The talk's strongest proof (`07:46–08:30`) is that SFX alone creates the illusion of physical collision. Essential for Thumb War where thumbs overlap on small portrait screens. Feeds **§7 Audio identity**.
2. **Screen shake / trauma (`12:04–12:43`)** — Highest visual-impact-to-effort ratio. Directly drives **§7** (`trauma 0.35–0.7`) on Lunge Press, Even Clash, and Parry, and **§6.2** camera kick.
3. **Hit-flash (`06:59–07:12`)** — Instantaneous 1–3 frame white/bright flash at contact sells collision timing even when the player's own thumb partially covers the screen (§2 C14). Feeds **§7** (`white flash at contact`).
4. **Hit-scale pop & impact wobble (`06:13–06:26`, `06:52–06:58`)** — Gives weight to hits without moving logical tip coordinates (§4.1). Feeds **§7** (`squash on target thumb`).
5. **Velocity / offset squash & stretch (`05:35–06:12`, `06:39–06:51`)** — Makes the 60 Hz procedural thumb rig (§12.4) feel elastic and alive during Jab, Lunge, and Flank startups/actives (§4.3).
6. **Impact & celebratory particles (`09:56–10:25`, `11:32–11:50`)** — Covers **§7** sparks, flying Grip chunks, sweat-drops, Kick-out burst, and Bout-won confetti; must be pooled/darkened (`10:57`) to protect readability and 60 fps (§15.1).
7. **Slow-motion for big moments (`11:10–11:30`)** — Directly maps to **§7** Parry (`slow-mo 0.3 s`), Reversal, and **§4.6** Grit second-chance flick.
8. **Exponential smoothing & overshoot tweening (`02:43–05:06`)** — The backbone of **§6.2** Dynamic camera follow/push-in, **§12.4** thumb return-to-neutral, and **§9** snappy HUD/banner transitions.
9. **Motion trail (`11:51–12:03`)** — Clarifies fast Lunge and Flank arcs (§4.3) and directly supports **§11.4** (`impact trails (2)` cosmetic) and **§9** (`show input trail`).
10. **Background music (`09:16–09:31`)** — Bridges the 30-second escalation phases (**§4.7** Opening Clash → Sweaty Palms → Sudden Grip) and elevates the **§12.1** Title Bout presentation.

---

## Implications & Contradictions for §7

1. **Gap — Hit-stop is absent from this talk:**
   - **Observed:** Jonasson & Purho demonstrate continuous juice (tweens, squash/stretch, particles, screen shake, SFX) and only use slow-motion briefly (`11:16`) to show shatter. Discrete hit-stop frames (`4–30 f` in §7) are not covered.
   - **Implication:** §7's hit-stop table remains grounded in D1 (Sakurai / *Design Specifics*), while D3 supplies the *non-freezing* presentation layers that run alongside or immediately after hit-stop.

2. **Tension / Potential Contradiction — Screen shake vs. §6.2 camera-lock rule:**
   - **Bible §6.2:** *"Never moves during the first 4 f after any input, to protect readability."*
   - **Bible §7:** Applies `trauma 0.4` on Lunge Press (`5 f` hit-stop), `0.35` on Even Clash (`4 f` hit-stop), and `0.7` on Parry (`6 f` hit-stop).
   - **Resolution:** Ensure camera shake/trauma never shifts logical sim positions (§4.1) and either **begins on the release frame after hit-stop** or is exempt from the 4 f input-follow deadzone (since shake is zero-mean oscillation, unlike camera framing pan). Also explicitly cross-reference **§15.3 Reduced motion** (disabling shake and white flash) in §7, echoing the talk's warning against "freight train mode" (`12:31–12:43`).

3. **Gap — Performance budget for stacked particles (§7 vs. §15.1):**
   - **Observed (`15:03`):** Enabling all particle/shatter/trail effects together noticeably tanked the demo's frame rate.
   - **Implication:** §7 specifies sparks, Grip chunks, sweat-drops, bursts, and confetti without budgets. Add a §7 implementation note: use fixed-size object pools, instanced/batched quads, and cap active particles so §15.1 (**60 fps, ≤ 60 draw calls**) holds on mid-range phones even during Sudden Grip (`0:25–0:30`).

4. **Gap — Missing arena/ring-rope bounce & non-Lunge squash in §7:**
   - **Observed (`07:13–07:45`):** Bouncy arena lines and subtle global scale pulses make the environment feel connected to impacts.
   - **Implication:** §7 currently mentions `rope-twang SFX` on Kick-out but no visual ring-rope/canvas flex. Adding subtle ring-rope bounce on Parry, Pin-landed, and Kick-out would reinforce §12.1's miniature wrestling ring. Similarly, adding a small scale-pop/squash on **Jab Nudge** and **Even Clash** (not just Lunge Press) would make fast exchanges feel snappier.

5. **Gap — Debris contrast discipline (`10:57–11:09`):**
   - **Observed:** Darkening falling blocks prevents them from visually competing with active gameplay elements.
   - **Implication:** §7 VFX (sparks, Grip chunks, confetti) should stay lower-luminance or briefly fade so they never obscure the **Pin ring**, **kick-out arc**, or **team rim-lights** (§6.3).

---

```json
{
  "job": "D3",
  "techniques": [
    { "name": "Distinct color coding", "timestamp": "02:19", "applies": true, "where": "§6.3 team rim-lights (teal vs coral), §12.2 palette", "rank": 0 },
    { "name": "Exponential smoothing (x += (target - x) * 0.1)", "timestamp": "03:54", "applies": true, "where": "§6.2 Dynamic camera follow, §12.4 thumb return-to-neutral, §9 HUD", "rank": 8 },
    { "name": "Linear entrance tweening", "timestamp": "04:20", "applies": true, "where": "§9 chant intro / round reset, §10 coaching bar", "rank": 0 },
    { "name": "Ease-out (slow-down) tweening", "timestamp": "04:35", "applies": true, "where": "§6.2 camera push-in, §9 UI panels", "rank": 0 },
    { "name": "Overshoot (back-out) easing", "timestamp": "04:48", "applies": true, "where": "§9 result/win banners, §4.6 Pin ring snap", "rank": 0 },
    { "name": "Bounce easing", "timestamp": "05:00", "applies": true, "where": "§9 Trophy Road / Coin popups", "rank": 0 },
    { "name": "Tweening rotation & scale", "timestamp": "05:07", "applies": true, "where": "§9 match intro / cosmetic unlock reveals", "rank": 0 },
    { "name": "Staggered / random delay on tweens", "timestamp": "05:19", "applies": true, "where": "§9 pre-bout chant / result breakdown", "rank": 0 },
    { "name": "Velocity / offset squash & stretch on player actor", "timestamp": "05:35", "applies": true, "where": "§4.3 Lunge/Flank/Jab presentation, §12.4 procedural thumb rig", "rank": 5 },
    { "name": "Hit-scale pop on projectile/actor", "timestamp": "06:13", "applies": true, "where": "§7 Jab Nudge, Lunge Press, Even Clash", "rank": 4 },
    { "name": "Velocity-aligned rotation", "timestamp": "06:27", "applies": false, "where": "§4.2 facing vector already drives IK orientation (§12.4)", "rank": 0 },
    { "name": "Velocity-based stretch", "timestamp": "06:39", "applies": true, "where": "§4.3 Lunge & Flank active frames", "rank": 0 },
    { "name": "Impact wobble (oscillating stretch)", "timestamp": "06:52", "applies": true, "where": "§7 Lunge Press squash, §4.4 Staggered/Slipped", "rank": 0 },
    { "name": "Hit-flash (white flash on impact)", "timestamp": "06:59", "applies": true, "where": "§7 Even Clash white flash at contact, Parry, Lunge Press", "rank": 3 },
    { "name": "Global / neighbor scale pulse on hit", "timestamp": "07:13", "applies": true, "where": "§12.1 arena ring ropes / turnbuckles on heavy hits", "rank": 0 },
    { "name": "Bouncy arena walls / lines", "timestamp": "07:32", "applies": true, "where": "§7 / §12.1 miniature wrestling ring ropes on Clash, Parry, Kick-out", "rank": 0 },
    { "name": "Audio-driven physicality (Swink demo)", "timestamp": "07:46", "applies": true, "where": "§7 Audio identity (reinforces contact on small mobile screens)", "rank": 0 },
    { "name": "Layered event-specific SFX", "timestamp": "08:31", "applies": true, "where": "§7 thud, grunt, knuckle-crack, rope-twang, announcer", "rank": 1 },
    { "name": "Background music", "timestamp": "09:16", "applies": true, "where": "§9 Settings music volume, §12.1 Title Bout atmosphere", "rank": 10 },
    { "name": "Impact smoke puff particles", "timestamp": "09:56", "applies": true, "where": "§7 Jab Nudge sparks, Even Clash, Parry", "rank": 6 },
    { "name": "Fade-out tween on destruction", "timestamp": "10:28", "applies": false, "where": "Not applicable to thumbs (use for Grip chunk/VFX fade)", "rank": 0 },
    { "name": "Gravity / fall-away on destruction", "timestamp": "10:41", "applies": true, "where": "§7 Lunge Press Grip chunk flies off, Slipped sweat-drops", "rank": 0 },
    { "name": "Push impulse & spin on debris", "timestamp": "10:48", "applies": true, "where": "§7 Grip chunks / sparks flying from impact vector", "rank": 0 },
    { "name": "Depth darkening on inactive debris", "timestamp": "10:57", "applies": true, "where": "§6.3 Readability (keep VFX lower contrast than thumbs & pin ring)", "rank": 0 },
    { "name": "Shatter + temporary slow-motion", "timestamp": "11:10", "applies": true, "where": "§7 Parry slow-mo 0.3 s, Reversal freeze + slow-mo, §4.6 Grit", "rank": 7 },
    { "name": "Destruction debris particles", "timestamp": "11:32", "applies": true, "where": "§7 Kick-out burst, Parry", "rank": 0 },
    { "name": "Celebratory / paddle hit particles (confetti)", "timestamp": "11:41", "applies": true, "where": "§7 Bout won confetti", "rank": 0 },
    { "name": "Motion trail", "timestamp": "11:51", "applies": true, "where": "§11.4 impact trails (2) cosmetic, §9 show input trail, §4.3 Lunge/Flank", "rank": 9 },
    { "name": "Screen shake", "timestamp": "12:04", "applies": true, "where": "§7 trauma (0.35–0.7), §6.2 Dynamic camera kick", "rank": 2 },
    { "name": "Googly eyes + blinking + tracking", "timestamp": "12:50", "applies": false, "where": "Not applicable per §12.1 Inked Comic art direction", "rank": 0 },
    { "name": "Reactive facial expression & exaggerated scale", "timestamp": "13:25", "applies": false, "where": "Replaced by §12.4 grip_tense/celebrate/defeat poses & §7 Slipped wobble", "rank": 0 }
  ]
}
```
