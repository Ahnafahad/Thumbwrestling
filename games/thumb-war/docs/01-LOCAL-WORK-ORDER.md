# Thumb War — Local Work Order (for AGY + local Opus)

> **Audience:** the agents on the local machine (AGY for video analysis, local Opus for orchestration, Blender, files and git).
> **Goal:** do *only* what the cloud can't: analyse the locally downloaded videos and produce assets. Keep it light.
> **Source of truth:** [`00-GAME-BIBLE.md`](00-GAME-BIBLE.md). Section references like `§4.6` point there.
> **Return path:** commit outputs on a branch named `local/<topic>` in this repo, then push. Never commit the raw videos.

---

## Priority order (do in this order, stop whenever time runs out)

| # | Package | Needs CD decision first? | Effort | Unblocks (cloud) |
|---|---|---|---|---|
| 1 | **Video analysis, Tier 1** (jobs **G1 first**, then A1, A2, B1, C1, D1, D2) | no | ~2 h AGY | sim space model + numbers (P1) |
| 2 | **Video analysis, Tier 2** (all remaining jobs) | no | ~2–3 h AGY | feel, bots, onboarding (P2) |
| 3 | Joint-angle extraction (optional MediaPipe pass, job B4) | no | ~1 h | rig limits |
| 3a | **Grip blockout** (Blender, Part 2 §4a): real grip + 8 key poses from G1 | no | ~1–2 h | camera framing, sim geometry check, final hands |
| 4 | **Hands** (Blender) to the rig contract | **no** (unblocked 2026-12-18: follow `ART_DIRECTION.md`; hands must read from above *and* from the side) | larger | P5 |
| 5 | Arena, cosmetics, VFX textures, UI icons | no (ART_DIRECTION.md) | larger | P5 |
| 6 | Audio pack | no (ART_DIRECTION.md) | medium | P5 |
| 7 | **Own reference capture (CD + a friend, phone)**: grip photos from front, side and top + 120 fps slow-mo of lunges, dodges, pins | no | 15 min | **ground truth for every joint** where videos are unclear; feel tuning |

---

## Part 1 — Video analysis

### 1.0 How to run every job (applies to all)

1. Feed AGY the video file(s) listed for the job, plus the job's **questions** below.
2. Paste this **standard preamble** before the questions:

```
You are analysing reference video for an original mobile thumb-wrestling game.
Be precise and evidence-based. For every claim, give the timestamp (mm:ss) where it is visible.
When asked for timings, measure them by stepping frames; report the video's fps and the
measurement method. Give numbers as ranges with sample counts (e.g. "180–260 ms, n=7").
Separate OBSERVED facts from INTERPRETATION. If something is not visible in the video, say
"not observable" — do not guess. Do not describe or reproduce copyrighted characters, logos,
UI art or music in a way meant for copying; describe mechanics and principles only.
Output two blocks: (1) a Markdown report with the headings given, (2) a JSON object that
matches the schema given, inside a ```json fence.
```

3. Save outputs as:
   - `games/thumb-war/docs/research/<JOB_ID>-<slug>.md` (report + JSON block)
   - optional stills: `games/thumb-war/docs/research/stills/<JOB_ID>-<mmss>.jpg` (max 6 per job, ≤ 200 KB each, only frames that prove a point)
4. Commit with message `research: <JOB_ID> <slug>` on branch `local/research`.

### 1.1 Files on disk → job IDs

| File (as downloaded) | ID used below |
|---|---|
| How To Win At Thumb War (Exposed) 😁 [UvLzj6F4c_o].mp4 | `UvLzj6F4c_o` |
| How to Win at Thumb Wrestling [Y17YCir0Ki8].mp4 | `Y17YCir0Ki8` |
| The World Thumb Wrestling Championships [xyCXJSDTTSk].mp4 | `xyCXJSDTTSk` |
| The World Thumb Wrestling Championships Is an Actual Thing [GQi6caQ9ukI].mp4 | `GQi6caQ9ukI` |
| Vinnie Victory VS. Big Time TWF Thumber Summer [sX57NNwIHPo].mp4 | `sX57NNwIHPo` |
| Abduction vs. Adduction, Flexion vs. Extension and Opposition of the Thumb [P4WPk5mUr8I].mp4 | `P4WPk5mUr8I` |
| Biomechanics of the thumb： movements at the first carpometacarpal joint [ZafGjxQxe8I].mp4 | `ZafGjxQxe8I` |
| Motions Of The Thumb - Everything You Need To Know - Dr. Nabil Ebraheim [b-05riM9YaI].mp4 | `b-05riM9YaI` |
| HOW TO DEAL WITH NEW STAMINA SYSTEM IN WWE 2K26 … [DKz3ohcCfSI].mp4 | `DKz3ohcCfSI` |
| THUMB FIGHTER ｜ Mobile Games [4cNUq7BmDmo].mp4 | `4cNUq7BmDmo` |
| WWE 2K25 - How To Reverse EVERYTHING! … [LMmyEuaNbMA].mp4 | `LMmyEuaNbMA` |
| WWE 2K26 Controls - Everything You Need To Get Started! … [DMaOtKrPbAA].mp4 | `DMaOtKrPbAA` |
| Analysis： Playing, Fast and Slow [g4-EyNJhcQ8].mp4 | `g4-EyNJhcQ8` |
| Analysis： The Three Types of Fighting Gamers (Laugh's Theory) [Qn6FHt2RCV0].mp4 | `Qn6FHt2RCV0` |
| Breaking Down Attack Animations [Animation] [LewXWM7HDd8].mp4 | `LewXWM7HDd8` |
| Eight Hit Stop Techniques [Design Specifics] [tycbMSjDDLg].mp4 | `tycbMSjDDLg` |
| Juice it or lose it - a talk by Martin Jonasson & Petri Purho [Fy0aCDmgnxg].mp4 | `Fy0aCDmgnxg` |
| Stop for Big Moments! [Design Specifics] [OdVkEOzdCPw].mp4 | `OdVkEOzdCPw` |
| The Gamer's Brain, Part 2： UX of Onboarding and Player Engagement [Paf6B1jleCo].mp4 | `Paf6B1jleCo` |
| What is a ROLLBACK？ … [oZCkPK_9O50].mp4 | `oZCkPK_9O50` |

---

### G — Grip geometry (ground truth). Do this first.

#### G1 · Grip geometry & full-hand pose (all 5 fingers, every joint) — **Tier 1, first job**
**Why:** the cloud look-dev hands were placed by guesswork and the grip, thumb position and thumb angles are wrong. This job sets the real geometry that **both** the simulation's space model (bible §4.2) and the Blender hands are built on. Precision matters more than speed here.
**Videos:** `xyCXJSDTTSk`, `sX57NNwIHPo`, `GQi6caQ9ukI`, `Y17YCir0Ki8`, `UvLzj6F4c_o`
**Questions**
1. **The grip:** which hands (right to right?), how the four fingers hook (whose fingers are on top), palm orientation, wrist angles, height of the hands, elbows on the table or not. Give stills from the front, side and (if any) top.
2. **Thumb bases:** distance between the two thumb bases (in thumb widths and thumb lengths) and their arrangement (side by side, diagonal, opposite).
3. **Fighting surface:** the shape and size (in thumb lengths) of the area the tips move over (top of the clasped fist). Where pins land (on the opponent's thumb nail? first joint? knuckle?).
4. **Neutral thumb posture:** estimated bend at CMC, MCP and IP (degrees), lean direction, tip height above the fist.
4b. **Every other finger, every joint, both hands:** for index, middle, ring and pinky give MCP, PIP and DIP flexion (degrees) and MCP spread, in the neutral grip and whether they change during pins or lunges. Say exactly which finger of one hand hooks over/under which finger of the other, where fingertips rest (on the opponent's palm? back of hand?), and how tight the clasp is (gap between palms). Also the wrist (flex/extension, deviation, forearm rotation) and forearm angle to the table.
5. **Key poses** with timestamp and estimated joint angles plus tip offset from neutral: wind-up, lunge, side dodge, duck/tuck, feint, pin (both the pinning and the pinned thumb), kick-out/escape.
6. **What else moves:** do wrists twist, does the clasp tilt or slide during a bout? (decides whether thumb bases move in the sim)
7. **Reach:** the furthest a tip travels from neutral forward, back, sideways and up (in thumb lengths).
**Headings:** Grip · Bases · Surface · Neutral pose · Key poses · Wrist & clasp motion · Reach · Implications for §4.2 and §12.4
**Stills:** up to 10 for this job (front/side/top of the grip and one per key pose).
**JSON schema**
```json
{ "job": "G1",
  "grip": { "hands": "", "finger_hook": "", "palm_orientation": "", "wrist_deg": 0, "elbows": "", "stills": [""] },
  "bases": { "distance_thumb_widths": 0, "distance_thumb_lengths": 0, "arrangement": "" },
  "surface": { "shape": "", "size_thumb_lengths": [0, 0], "pin_contact_point": "" },
  "neutral_pose_deg": { "cmc_flex": 0, "cmc_abd": 0, "mcp": 0, "ip": 0, "tip_height_thumb_lengths": 0 },
  "fingers_neutral_deg": [{ "hand": "p1|p2", "finger": "index|middle|ring|pinky", "mcp_flex": 0, "mcp_spread": 0, "pip": 0, "dip": 0, "hooks_over": "", "tip_rests_on": "" }],
  "wrist_deg": { "flex": 0, "deviation": 0, "pronation": 0, "forearm_to_table": 0 },
  "palm_gap_thumb_widths": 0,
  "poses": [{ "name": "", "timestamp": "", "cmc_flex": 0, "cmc_abd": 0, "mcp": 0, "ip": 0, "tip_offset_thumb_lengths": [0, 0, 0] }],
  "wrist_and_clasp_motion": "",
  "reach_thumb_lengths": { "forward": 0, "back": 0, "lateral": 0, "up": 0 } }
```

### A — Real thumb wrestling (rules, moves, pacing, culture)

#### A1 · Move taxonomy & timing — **Tier 1**
**Videos:** `sX57NNwIHPo`, `xyCXJSDTTSk`, `Y17YCir0Ki8`, `UvLzj6F4c_o`
**Questions**
1. List every distinct thumb action seen (feint, lunge, dodge sideways, duck/tuck, pin, escape, hold-and-wait…). For each: description, which direction relative to the opponent, how often it appears, example timestamps.
2. Measure: lunge onset → contact time; dodge reaction time after an opponent's lunge onset; pin duration until the call; escape attempts and their success.
3. How long is each bout from "go" to pin? (all bouts visible, n and distribution)
4. What makes a pin "count" (contact point, duration, referee call)? What fouls or illegal moves exist (e.g. using other fingers, lifting elbows)?
5. Which tricks do "how to win" videos teach (`Y17YCir0Ki8`, `UvLzj6F4c_o`)? Rate each as mind game vs reflex vs strength.
**Report headings:** Moves · Timings · Bout lengths · Pin & foul rules · Tricks · Design implications for §4
**JSON schema**
```json
{ "job": "A1", "fps_measured": 0,
  "moves": [{ "name": "", "description": "", "direction": "forward|back|lateral|down|up", "frequency": 0, "timestamps": [""] }],
  "timings_ms": { "lunge_to_contact": [0,0,0], "dodge_reaction": [0,0,0], "pin_duration_to_call": [0,0,0] },
  "bout_lengths_s": [0],
  "pin_rule": "", "fouls": [""],
  "tricks": [{ "name": "", "type": "mind|reflex|strength", "timestamp": "" }] }
```

#### A2 · Rules, ritual & match structure — **Tier 1**
**Videos:** `xyCXJSDTTSk`, `GQi6caQ9ukI`, `sX57NNwIHPo`
**Questions**
1. Exact starting ritual (chant words, bow, tapping thumbs side to side). How many beats? How long in seconds?
2. Grip configuration of the hands (which fingers lock, how high the hands are held, whether the free hand does anything).
3. Match format (single pin? best of N? time limits? rounds?). Referee role and calls.
4. Arena and props: ring, mini rings, tables, outfits, thumb costumes and decorations. List all decoration types seen (feeds cosmetics).
5. Crowd and commentary: what moments get the biggest reactions? (timestamps)
**Headings:** Ritual · Grip · Format · Referee · Props & cosmetics · Crowd peaks
**JSON:** `{ "job":"A2", "chant": {"words":"", "beats":0, "duration_s":0}, "grip":"", "format":"", "referee_calls":[""], "decorations":[{"type":"", "description":"", "timestamp":""}], "crowd_peaks":[{"timestamp":"", "event":""}] }`

#### A3 · Broadcast readability
**Videos:** `xyCXJSDTTSk`, `sX57NNwIHPo`
**Questions:** Which camera angles make the action readable (overhead / over-the-knuckle / side)? At which angles do lunges, dodges and pins become ambiguous? Rank the angles by readability with timestamps. **This directly informs open decision D1 (camera).**
**JSON:** `{ "job":"A3", "angles":[{"name":"", "readability_1to5":0, "what_reads_well":"", "what_is_ambiguous":"", "timestamps":[""]}] }`

### B — Thumb biomechanics (rig constraints)

#### B1 · Range of motion per joint — **Tier 1**
**Videos:** `ZafGjxQxe8I`, `b-05riM9YaI`, `P4WPk5mUr8I`
**Questions**
1. For each joint (CMC, MCP, IP): which motions (flexion/extension, abduction/adduction, opposition, rotation) and **degree ranges** stated or shown. Mark "stated" vs "estimated from video".
2. Which joint produces most of the tip's reach toward an opponent? Which produces lateral sweep? Which produces pressing down?
3. Coupled motions (e.g. opposition = abduction + flexion + rotation at CMC).
**JSON:** `{ "job":"B1", "joints":[{"joint":"CMC|MCP|IP", "motion":"", "min_deg":0, "max_deg":0, "source":"stated|estimated", "timestamp":""}], "reach_driver":"", "lateral_driver":"", "press_driver":"", "couplings":[""] }`

#### B2 · Motion to in-game move mapping
**Videos:** same as B1.
**Questions:** For each game move in bible §4.3 (Jab, Lunge, Tuck, Retreat, Step, Flank, Pin, Kick-out), which joint motions produce it, and what is a natural *anticipation pose* (wind-up) for it?
**JSON:** `{ "job":"B2", "moves":[{"move":"", "joint_motions":[""], "anticipation_pose":"", "follow_through":""}] }`

#### B3 · Natural speed limits
**Videos:** same plus `sX57NNwIHPo`
**Questions:** Fastest observed thumb movements (deg/s or cm/s estimate), typical vs max. Used to keep animation believable.

#### B4 · (Optional) Landmark extraction — local Opus, not AGY
Run MediaPipe Hand Landmarker (VIDEO mode) on `sX57NNwIHPo` and `xyCXJSDTTSk` segments where a thumb is clearly visible. Export per-frame 21-point landmarks and computed thumb joint angles (CMC/MCP/IP) to `docs/research/B4-landmarks/<video>-<start>-<end>.json`. Report the angle min/max per joint. *Skip if setup takes longer than 30 min.*

### C — Pinning, stamina, reversals, competitor

#### C1 · Pin & kick-out minigame mechanics — **Tier 1**
**Videos:** `DMaOtKrPbAA`, `LMmyEuaNbMA`
**Questions**
1. How does pin kick-out work (input, visual indicator, timing zone)? How does the zone size change with health or stamina? Measure the zone as a % of the meter and the sweep speed if visible.
2. Reversal windows: what triggers them, how wide (ms/frames), what feedback shows success or failure?
3. Which UI elements communicate danger before a pin? What would confuse a new player?
**JSON:** `{ "job":"C1", "kickout": {"input":"", "zone_pct":[0,0], "sweep_period_ms":0, "scales_with":""}, "reversal": {"window_ms":[0,0], "triggers":[""], "feedback":""}, "danger_cues":[""], "confusions":[""] }`

#### C2 · Stamina system
**Videos:** `DKz3ohcCfSI`, `DMaOtKrPbAA`
**Questions:** What drains and refills stamina, at what rates? What happens at empty (lockout length, what's disabled)? How is the depleted state shown? Anti-spam rules?
**JSON:** `{ "job":"C2", "drains":[{"action":"", "amount":""}], "regen":"", "empty_state": {"duration_s":0, "disabled":[""], "visual":""}, "anti_spam":"" }`

#### C3 · Competitor teardown: Thumb Fighter
**Video:** `4cNUq7BmDmo`
**Questions:** Controls, camera, modes, match length, progression/monetization, art style. List **what works**, **what's weak**, and **5 concrete ways Thumb War must be better**. Do not describe their art for copying; describe mechanics and UX only.
**JSON:** `{ "job":"C3", "controls":"", "camera":"", "match_length_s":[0,0], "modes":[""], "monetization":[""], "works":[""], "weak":[""], "we_must_beat":[""] }`

#### C4 · Reversal "readability" (UX)
**Video:** `LMmyEuaNbMA`
**Questions:** How does the game teach a player *when* a reversal is possible? Prompt timing relative to the incoming attack (ms)? Lessons for our Counter and Reverse-pin cues.

### D — Game feel, players, netcode, onboarding

#### D1 · Hit-stop catalogue — **Tier 1**
**Videos:** `tycbMSjDDLg`, `OdVkEOzdCPw`
**Questions:** List each technique (name, what freezes, for how many frames, what still moves e.g. shake on the victim, who freezes attacker vs victim). Which apply to: Nudge, Press, Clash, Parry, Pin, Kick-out, Reversal, Bout win (bible §7)?
**JSON:** `{ "job":"D1", "techniques":[{"name":"", "what_freezes":"", "frames":[0,0], "what_moves":"", "timestamp":""}], "mapping":[{"our_event":"", "technique":"", "frames":0}] }`

#### D2 · Attack animation anatomy — **Tier 1**
**Video:** `LewXWM7HDd8`
**Questions:** Recommended anticipation / active / recovery proportions; how anticipation communicates power; smear and pose tricks. Suggest frame splits for our Jab (fast) and Lunge (heavy) consistent with bible §4.3, and flag any number in §4.3 you would change and why.

#### D3 · Juice checklist
**Video:** `Fy0aCDmgnxg`
**Questions:** List every juice technique demonstrated (in order, with timestamp). For each: applies to Thumb War? where? Mark top 10 by impact for our game.
**JSON:** `{ "job":"D3", "techniques":[{"name":"", "timestamp":"", "applies":true, "where":"", "rank":0}] }`

#### D4 · Fast and slow decisions
**Video:** `g4-EyNJhcQ8`
**Questions:** Key thresholds (human reaction times cited, what counts as reactable vs must-read). Implications for our Jab (≈ 133 ms to active) vs Lunge (≈ 300 ms). Are our numbers in the right bands?

#### D5 · Player types → bot personalities
**Video:** `Qn6FHt2RCV0`
**Questions:** Summarize the three player types accurately (names as used in the video). Map each to our bots (Hustler, Lightning, Professor — bible §8): does the mapping hold? What behaviour should each bot show so players *feel* the type? How should each type be weak?

#### D6 · Rollback parameters
**Video:** `oZCkPK_9O50`
**Questions:** Concepts and any numbers stated (input delay frames, rollback depth, visual artifacts). Anything that contradicts bible §14?

#### D8 · Onboarding principles
**Video:** `Paf6B1jleCo` (57 min; analyze in segments if needed)
**Questions:** Extract the onboarding principles (perception, attention, memory, motivation, emotion, game flow…) with timestamps. For each, one concrete rule for our JIT coaching bar (bible §10). Flag anything in §10 that violates a principle.
**JSON:** `{ "job":"D8", "principles":[{"name":"", "summary":"", "timestamp":"", "rule_for_thumb_war":""}], "violations_in_section_10":[""] }`

### 1.2 Final step for research: synthesis (local Opus, 15 min)
After all jobs are in, write `docs/research/00-SYNTHESIS.md`: a table of every bible number or claim the research **confirms**, **contradicts** (with proposed new value) or **can't verify**, citing job IDs. The cloud session applies the changes to the bible.

---

## Part 2 — Assets (unblocked: D1 and D3 signed 2026-12-18; style brief in `ART_DIRECTION.md`)

### 4a · Grip blockout (do first, small, after G1)
From G1's stills and numbers, block out **two right hands in the real thumb-war grip** in Blender. Simple shapes are fine; correctness of placement and angles is the point. Use the rig contract's bone names (bible §12.4). Pose library: `neutral`, `windup`, `lunge`, `dodge_l`, `tuck`, `pin` (pinning thumb), `pinned`, `kickout`.
**Every bone of all five fingers on both hands is posed to G1's measured angles** (thumb CMC/MCP/IP, each finger MCP/PIP/DIP, wrist): when the blockout is rendered next to a G1 still from the same angle, the two must match. Put a side-by-side comparison render (still vs blockout) for front and side in `renders/`. If G1 can't see a joint, pose it from the CD's own reference photos (job 7) and say so in NOTES.md.
Deliver on `local/assets`: `games/thumb-war/assets/blockout/grip-blockout.glb` (both hands, poses as actions) plus front, side and top PNG renders of `neutral` and `pin` (`assets/blockout/renders/`, ≤ 300 KB each) and a short `assets/blockout/NOTES.md` with the measured base distance and tip reach in metres. The cloud uses this to correct camera framing and to check the sim's space model; the final hands are built on it.

General rules for every asset:
- **Original work only.** No copying the look of WWE, Thumb Fighter or any game or brand. CC0 bases (e.g. Blender Studio Human Base Meshes) are fine; record them.
- Every file gets an entry in `games/thumb-war/assets/asset-manifest.json`: `{ "id", "path", "type", "source": "original|cc0|generated", "tool", "base_asset", "license", "author", "notes" }`.
- Commit on branch `local/assets`. Max 5 MB per file. Keep sources (`.blend`, `.psd`) **out of git** (store locally) unless < 5 MB.

### 2.1 Hands (Blender) — **follow bible §12.4 rig contract exactly**
- Deliver `assets/models/hand_v1.glb` with bone names `wrist, thumb_cmc, thumb_mcp, thumb_ip, thumb_tip, index_01..03, middle_01..03, ring_01..03, pinky_01..03`.
- Rest pose: interlocked-grip pose (four fingers curled to grip the opponent's fingers), thumb upright.
- Clips: `grip_idle` (2 s loop, subtle breathing), `grip_tense`, `celebrate`, `defeat`. No thumb animation (the game drives the thumb by IK).
- Sockets (empties): `socket_tip, socket_nail, socket_ring, socket_wrap`.
- Budgets: ≤ 12k tris (plus `hand_v1_lod1` ≤ 6k), one PBR material, base colour + normal/roughness maps ≤ 1024². Skin tone driven by a material tint (provide a neutral albedo).
- Validate with glTF Validator (0 errors). Optional: `gltf-transform optimize` (the cloud can do this step too).
- Add a turntable render (`assets/previews/hand_v1.png`, 1024×1024) for visual review.

### 2.2 Arena
`assets/models/arena_ring.glb`: mini wrestling ring around the interlocked hands, ≤ 20k tris, baked AO welcome, 1 material atlas ≤ 2048². Preview render required.

### 2.3 Cosmetics (24 at launch; bible §11.4)
Each cosmetic: a `.glb` that attaches to a named socket, ≤ 1.5k tris, shares a 1024² atlas where possible, plus a 256×256 icon PNG on transparent background. They must not enlarge the thumb silhouette by > 10% or hide the tip.

### 2.4 2D (image generation tools you already have)
UI icons (move icons, Grip, trophy, coin), logo concepts (working title), coaching-bar arrows, VFX sprite sheets (sparks, sweat drop, impact ring, kick-out arc). Deliver PNG at 2× size; the cloud session optimizes.

### 2.5 Audio
Original only. Foley: knuckle cracks, skin squeaks, table thuds, rope twang. Crowd bed (loop) and reactions (ooh, rise, roar). Announcer lines: "One! Two! Three!", "Kick out!", "Reversal!", "Sudden Grip!", "Winner!", and the chant "One, two, three, four, I declare a thumb war". Deliver 48 kHz WAV; the cloud converts to Opus/WebM.

### 2.6 Slow-mo reference (CD, optional, high value)
Record at 120 fps, phone on a tripod, dark table, as described in blueprint v0 §7E. Drop the files locally and run job B4 on them instead of the YouTube clips.

---

## What the local machine should *not* do
Game code, tests, backend, deployment, documentation edits to the bible (propose changes in `00-SYNTHESIS.md` instead). The cloud session owns those, so the two sessions never edit the same files.
