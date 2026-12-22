# THUMB WAR — Game Bible (PRD + GDD + Technical Design, v1.0 draft)

> **What this is:** the single source of truth for the game. Product requirements, game design,
> simulation rules, technical architecture, content specs, quality gates and build order in one
> document. Everything else (code, assets, research) traces back to a section here.
>
> **Status:** `DRAFT v1.4 — D1–D4, D7 decided; D5 deferred; D6, D8, D9 open · P1 core sim built (gate: §16.1 + §16.2 green, balance draft in docs/balance/)`
> **Creative Director:** project owner. **Lead developer:** Claude (cloud session).
> **Supersedes:** [`reference/blueprint-v0.md`](reference/blueprint-v0.md) (brainstorm, kept for history).
> **Companion:** [`01-LOCAL-WORK-ORDER.md`](01-LOCAL-WORK-ORDER.md) — the work the local machine does (video analysis, Blender, asset generation).
> **Next review:** 2026-12-25.

**Label legend** used throughout:
`LOCKED` agreed and not to be relitigated · `PROPOSED` lead-dev recommendation awaiting CD sign-off ·
`OPEN` needs a CD decision · `[TUNE]` starting number, expected to change in tuning passes ·
`[VERIFY:Xn]` to be confirmed by video-analysis job Xn in the local work order.

---

## Contents
1. [The game in one page](#1-the-game-in-one-page)
2. [Challenge review of blueprint v0](#2-challenge-review-of-blueprint-v0)
3. [Experience targets](#3-experience-targets-measurable)
4. [The fight: simulation rules](#4-the-fight-simulation-rules)
5. [Controls & gesture recognition](#5-controls--gesture-recognition)
6. [Camera & presentation](#6-camera--presentation)
7. [Game feel spec](#7-game-feel-spec)
8. [AI opponents](#8-ai-opponents)
9. [Modes, flows & screens](#9-modes-flows--screens)
10. [Onboarding](#10-onboarding-just-in-time)
11. [Progression, economy, cosmetics, styles](#11-progression-economy-cosmetics-styles)
12. [Art & audio direction](#12-art--audio-direction)
13. [Technical architecture](#13-technical-architecture)
14. [Online: netcode, matchmaking, anti-cheat](#14-online-netcode-matchmaking-anti-cheat)
15. [Performance, accessibility, platform](#15-performance-accessibility-platform)
16. [Quality gates & testing](#16-quality-gates--testing)
17. [Open decisions for the Creative Director](#17-open-decisions-for-the-creative-director)
18. [Build order](#18-build-order-final-quality-dependency-order)
19. [Cloud / local division of labour](#19-cloud--local-division-of-labour)
20. [Risk register](#20-risk-register)
21. [Research traceability](#21-research-traceability)
22. [Decision log](#22-decision-log)

---

## 1. The game in one page

**Pitch.** Real thumb wrestling, on your phone, played with your actual thumb. Open a link and you are
in a 30-second bout against a real person or a bot with a personality. It reads like a fighting game
(lunge, dodge, clash, pin, kick out) and feels like a schoolyard thumb war: fast, physical and funny.

**Platform.** Mobile-first browser game (PWA), portrait, one-handed. Desktop browsers supported with
mouse and keyboard. Native wrappers (Capacitor) are post-1.0.

**Modes.** Online Quick Match (trophy-based), Challenge a Friend (share a link), Play vs AI (3 personalities).

**Pillars** (every feature must serve at least one; any feature that hurts one is cut):
1. **Thumb is the controller.** Every action is a swipe, tap or flick the thumb already knows. No virtual buttons in a fight.
2. **Reads beat reflexes, reflexes still matter.** Fast moves must be *read*. Big moves can be *reacted to*. That is the mind game.
3. **30 seconds, always.** No bout ever exceeds 0:30. Every second escalates.
4. **Zero friction.** Link to fighting in under 10 seconds. No install, no sign-up, no download wall.
5. **Fair forever.** Cosmetics never change power. Styles are sidegrades. Beginners are never hard-countered by spend or grind.

**Anti-pillars** (we deliberately do not do these): pay-to-win, energy timers, loot boxes, disguised bots
in "online" matchmaking, ads during a fight, mandatory accounts, any input that needs two hands.

**Budget.** $0 cash. Open-source stack, free tiers, existing subscriptions. Anything that would
cost money requires CD approval first.

---

## 2. Challenge review of blueprint v0

Blueprint v0 was a strong brainstorm. Below, each idea is **kept**, **changed**, **cut** or **deferred**, with the reason.
This is the "challenge" pass you asked for: we fight these out on paper, not in code.

| # | Blueprint v0 said | Verdict | Why / what instead |
|---|---|---|---|
| C1 | "One shot, final, no prototype" | **Changed (interpretation)** | We build **no throwaway code**. Every line is production architecture from day one: the real deterministic sim, the real renderer, the real netcode interfaces. But *feel* cannot be one-shotted by anyone: timing windows are found by playing. So the plan has **tuning passes on final code** (§18), driven by bot simulations and your phone. Art slots in later through a fixed **rig contract** (§12.4), so swapping stand-in hands for final hands needs zero code changes. |
| C2 | Real-time combat over WebRTC + rollback | **Kept** | Correct call for a reflex game. Details in §14. |
| C3 | Use `netplayjs` drop-in rollback | **Cut** | Last commit Oct 2024 (checked 2026-12-18). Our sim is tiny (two thumbs), so a purpose-built rollback core is ~600 lines we fully control and test. `preyneyv/webrtc-pong` stays as a *reading* reference. |
| C4 | `trystero` serverless P2P for friend links | **Cut for production** | It relies on third-party public signaling networks we don't control (reliability, privacy, rate limits). We run our own signaling in a Cloudflare Durable Object (free tier). |
| C5 | Gameplay relayed or coordinated via Durable Objects | **Constraint found** | The DO free tier is **100k requests/day, and every WebSocket message counts**. Relaying 60 Hz inputs would exhaust it in minutes. DOs do **matchmaking + signaling only**. Gameplay goes peer-to-peer, with **Cloudflare TURN** as relay fallback (1,000 GB/month free; our traffic is roughly 0.3 MB per bout). |
| C6 | Floating-point physics / optional Rapier deterministic | **Changed** | Cross-browser float determinism (iOS Safari JavaScriptCore vs Chrome V8) is not guaranteed for transcendental math. The sim uses **integer fixed-point math and lookup tables only**. Rapier is cut: the fight doesn't need rigid bodies. |
| C7 | "3-capsule collision" per thumb | **Simplified** | Players read **thumb tips**, not invisible capsules. The sim models each thumb as a tip disc plus a height value. The 3-bone rig is *presentation* driven by IK toward the sim's tip. Less hidden state means fairer-feeling hits. |
| C8 | `use-gesture` / `hammer.js` for swipes | **Cut** | We need frame-quantized, deterministic, half→full-upgradable gestures with buffering. A custom Pointer Events recognizer (~300 lines, unit-tested) beats adapting a general library. |
| C9 | Haptics in coaching / feedback | **Changed** | iOS Safari has **no Vibration API**. Haptics are a bonus channel (Android). Every cue must also be visual and audio. |
| C10 | Vercel / Cloudflare Pages | **Changed** | One provider: **Cloudflare** (Workers Static Assets + Workers + DOs + TURN). Vercel Hobby is non-commercial-only, which is a trap if the game ever earns. |
| C11 | `the-hand` GLB as the rigged hand | **Changed** | That repo has **no code licence**. Its mesh derives from Blender Studio's *Human Base Meshes* (CC0) and is realistic-male, which clashes with a stylized look. The local Blender session builds **original stylized hands** to our rig contract, optionally starting from the CC0 base mesh. |
| C12 | MediaPipe + Kalidokit | **Kept, offline only** | Used by the local machine to turn reference video into joint-angle curves and ROM limits. Never shipped in the game. |
| C13 | Simultaneous "We-Go" turn-based (earlier idea) | **Cut** | Already pivoted; recorded for history. |
| C14 | Tap **on the target** to pin | **Changed** | On a phone, your own thumb covers the target. Pin = **tap anywhere** (or swipe down) while the pin ring is lit. Skill is *timing and positioning*, not aiming under your own thumb. |
| C15 | Pin kick-out "one flick" | **Kept + clarified** | Exactly one flick attempt per pin. Grit (comeback) grants a second attempt once per match. |
| C16 | 4 thumb styles at launch | **Kept, gated** | All 4 ship only if the balance gate passes (§16.4: every style pair within 45–55% win rate over 20k bot bouts). Otherwise the failing style slips to 1.1. |
| C17 | Matches end in 15–25 s, hard cap 30 s | **Kept + format question** | A *bout* (one fall) obeys this. Whether a *match* is one bout or best-of-3 is **OPEN D2**. |
| C18 | Matchmaking fills with bots | **Rule added** | Never disguise bots as humans (anti-pillar). If no opponent in 20 s, offer "Fight a bot while you wait" and keep searching. |
| C19 | Grip Coins + shop | **Kept, no real money at 1.0** | Coins are earn-only. No payments means no payment processor, tax or refund handling: true $0. |
| C20 | Name "Thumb War" | **OPEN D4** | Working title. Needs a trademark / store-name check before public launch. |
| C21 | "1, 2, 3, 4, I declare a thumb war" | **Added** | A traditional chant (public domain). Becomes the **pre-bout intro ritual**: thumbs tap side to side to the beat. Instantly recognizable, and it hides the netcode handshake. |
| C22 | Spaced-recall coaching | **Kept** | §10. |

---

## 3. Experience targets (measurable)

These are acceptance criteria, not aspirations. Each has a test in §16.

| Target | Value | How measured |
|---|---|---|
| Link open → first input in a fight | ≤ 10 s on 4G mid-range phone | Playwright + throttled network, real-phone spot check |
| Bout length | median 15–25 s, hard max 30.0 s | 20k bot-vs-bot bouts (§16.4) |
| Frame rate | 60 fps on mid-range phones (§15.1) | perf playtest, `renderer.info`, device check |
| Input → visible response | ≤ 50 ms local (≤ 3 frames) | frame-stamped input trace |
| Online feel | playable to 150 ms RTT; good ≤ 80 ms | netcode harness with injected latency / jitter / loss |
| Desync rate | 0 in 1,000 simulated online bouts | checksum harness |
| New-player first win vs Coach bot | ≥ 80% within first 2 bouts | onboarding funnel telemetry (local-only analytics, §15.4) |
| Beginner vs veteran fairness | Classic style ≥ 45% vs every style (bot sims) | balance gate |

---

## 4. The fight: simulation rules

### 4.1 Simulation principles `LOCKED`
- **Fixed 60 Hz tick.** One tick = one frame = 16.67 ms. All timings are in frames (`f`).
- **Deterministic:** integer fixed-point only, seeded RNG (none needed in the core fight), no `Math.sin` etc. in sim code. Same inputs give the same checksum on every engine.
- **Pure:** `step(state, inputP1, inputP2) → state`. No DOM, no time, no I/O. One package shared by client, bots, server verifier and tests.
- **Presentation never feeds back into the sim.** Animation, camera, VFX and audio read sim state and events only.
- The renderer interpolates between ticks and runs the sim with a **fixed-timestep accumulator** (never a clamped variable `dt`; the studio's 3D template showed how clamping makes game time drift from wall time on slow devices).

### 4.2 Space model
Top-down world, integer units. Seen from Player 1's side:

```
            y = +1000  (P2 base / knuckle)
                 ┌───────────────┐
                 │   P2 thumb    │      x: lateral, -1000 … +1000
    center line ─┼── y = 0 ──────┤      y: reach axis, toward opponent
                 │   P1 thumb    │      h: tip height, 0 (pressed flat) … 1000 (raised)
                 └───────────────┘
            y = -1000  (P1 base / knuckle)
```

- Each thumb: **tip** `(x, y)`, **height** `h`, **facing vector** (last move direction), **state** (§4.4).
- **Geometry to be corrected from research `[VERIFY:G1]`:** base arrangement, base distance, surface shape and reach come from the G1 grip analysis and the grip blockout (work order §4a), not from guesswork.
- Bases sit at `y = ±BASE_Y (600) [TUNE] [VERIFY:G1]` (P1 build: the sketch's ±1000 with REACH 850 left the tips 300 apart at full stretch, so they could never touch; tips start 500 apart and can both cross the center line). All numbers live in `packages/sim/src/config.ts`.
- Each tip is constrained to a reach disc around its base: `|tip − base| ≤ REACH (850) [TUNE] [VERIFY:B1,G1]`.
- **Contact:** tips closer than `CONTACT_R = 160 [TUNE]` horizontally.
- **On top:** in contact, the higher `h` is on top. Only the thumb on top can pin.
- Each player's input is in their *own* frame (swipe up = toward the opponent). The sim mirrors P2's input into world space.

### 4.3 Moves and frame data `PROPOSED [TUNE]`
Four swipe directions × two magnitude tiers. Within a tier, swipe length scales displacement linearly (8 quantized levels).
Frames: **S** startup (anticipation), **A** active, **R** recovery. "Vulnerable" means the pin ring can light (§4.6).

| Move | Input | S | A | R (whiff / hit) | Grip cost | Displacement | Notes |
|---|---|---|---|---|---|---|---|
| **Jab** | half up | 4 | 4 | 8 / 6 | 6 | reach +120…+220 | Not reactable (≈133 ms to active). Hit = **Nudge**: push target back 150, −6 Grip. Safe on whiff. |
| **Lunge** | full up | 12 | 6 | 22 / 14 | 18 | reach +300…+480 | Reactable (300 ms total). Hit = **Press**: target −15 Grip, **staggered 24 f (vulnerable)**. Whiff = attacker vulnerable through R. |
| **Tuck** | half down | 2 | 6 | 6 | 4 | reach −100…−180, h −250 | Evasive: lowers profile; contact checks against a tucked thumb use radius −40 during A. |
| **Retreat** | full down | 4 | 8 | 12 | 8 | reach −250…−400 | Counts toward stall (§4.8). |
| **Step** | half left/right | 3 | 5 | 7 | 5 | lateral ±120…±220 | Cheap repositioning. |
| **Flank** | full left/right | 8 | 8 | 16 | 12 | lateral ±300…±450, arcs +80 reach | Side attack. A hit counts as a Lunge hit from the side. |
| **Counter** | swipe *into* an incoming attack during its S or A | 2 | 6 | 20 (whiff) | 10 | toward the attacker | See Clash (§4.5). Replaces the normal move for that input. |
| **Pin** | tap / swipe-down while ring lit | 6 | — | 24 (whiff) | 15 | snaps onto the target | §4.6 |
| **Kick-out** | flick up while pinned | — | — | — | — | — | §4.6 |

**Cancels (feint chains):** during frames 1–3 of a Jab, Step or Tuck startup, a new swipe cancels into the new move (max 2 cancels in a chain, +4 Grip each). A cancelled-into Lunge gets **+3 S** and a visible tell (the "telegraphed finisher"). This gives the feint game without making Lunge unreactable. A full swipe in the *same* direction as the half move is the §5.2 upgrade, not a cancel (no telegraph, pays the cost difference), so feints into Lunge come from Step or Tuck.

**Grip costs, tuning pass 1** `[TUNE]` (balance report 2026-12-18): Jab 4, Lunge 13, Tuck 4, Retreat 6, Step 4, Flank 9, Counter 7, **Pin 5**. With the costs above nobody could afford a pin after 0:15.

**Input buffer:** one swipe arriving during S or R of the current move is buffered for 9 f (150 ms) and fires on the first actionable frame. A tap is buffered the same way, so a pin can be queued during recovery and fires if the ring is lit.

### 4.4 Thumb state machine
```
Neutral ─swipe→ Startup ─→ Active ─→ Recovery ─→ Neutral
   │                │          │
   │                │          ├─ Press landed → (target) Staggered 24f
   │                │          └─ Clash → Parried 30f | EvenClash 18f
   ├─ Grip hits 0 → Slipped 60f (first 30f vulnerable) → Neutral (Grip = 35)
   └─ Pin landed on me → Pinned → KickedOut | Reversed | Fall lost
```
Vulnerable states: Recovery after a whiffed Lunge, Flank or Pin; Staggered; Parried; Slipped (first 30 f).

### 4.5 Clash and parry `PROPOSED [TUNE]`
A clash happens when both thumbs are in **Active** frames, in contact, and moving into each other (approach vectors dot < −0.5).
- **Even Clash:** both actives started within 3 f of each other. Both −12 Grip, both pushed back 200, both 18 f recovery (not vulnerable). Hit-stop 4 f.
- **Parry:** one side's active started ≥ 4 f *later* (they met the attack instead of trading). `OPEN D8`: the P1 sim compares *move start* (who committed later); with *active start* a reactive Counter (≥ 11 f) almost always trades evenly and parries are 75% rarer (balance report, run D). The later side wins: attacker −25 Grip and **Parried 30 f (vulnerable)**; defender loses nothing. Hit-stop 6 f.
- A Counter that meets nothing whiffs: 20 f recovery and vulnerable. Spamming Counter is punishable.

This is the core "fast and slow" mind game: Jabs are too fast to react to and must be *read*. Lunges can be *reacted to* with a Counter. Feints bait Counters that whiff.

### 4.6 Pinning, kick-out, reversal, Grit `PROPOSED [TUNE]`
1. **Opening.** The opponent becomes vulnerable (whiffed Lunge or Flank, Staggered, Parried, Slipped).
2. **Pin ring.** If my tip is within `PIN_R = 210` of theirs and I'm not in S/R, a ring pulses on their thumb (also visible to them as a danger cue).
3. **Pin.** Tap anywhere or swipe down: Pin startup 6 f. If the target is still in range, still vulnerable and not higher than me when the 6 startup frames end, the pin lands (hit-stop 8 f). Otherwise it whiffs (24 f recovery, *I* am vulnerable).
4. **Count.** 3 beats, 30 f each (1.5 s). In **Sudden Grip** (§4.7) beats are 15 f.
5. **Kick-out.** The pinned player sees a timing arc sweeping across a sweet zone (period 36 f). **One flick up** per pin. Sweet zone size = `8% + 22% × (Grip/100)` of the arc. Hit → escape: both separate, pinned +10 Grip, pinner −10 Grip, 20 f reset. Miss or no flick → count completes → **fall lost**.
6. **Reverse pin** (anti-cheese, exactly as v0): only if **(a)** the pinner pinned while the defender had > 50 Grip *and* the defender's flick lands in the **center 30%** of the sweet zone, or **(b)** the defender Parries a Lunge while the attacker is Slipped. Result: positions swap and the original pinner is now pinned, at beat 2. (P1 build: (b) means the Parry itself drops the attacker to 0 Grip, since a Slipped thumb can't Lunge; "at beat 2" = one beat already counted, two to go. Each pin gets its own single flick.)
7. **Grit (once per match):** taking damage (Grip loss, Presses, being pinned) fills Grit. When full, the first failed kick-out instead triggers a **second, wide-zone flick** with a slow-mo dramatization. Used once, gone.

### 4.7 The 30-second clock `LOCKED` (from v0) with numbers `[TUNE]`
| Clock | Phase | Rules |
|---|---|---|
| 0:00–0:15 | **Opening Clash** | Grip regen +15/s after 30 f without spending. Stall rule active. |
| 0:15–0:25 | **Sweaty Palms** | Grip regen stops. All Grip costs ×1.5. Arena lighting tightens. |
| 0:25–0:30 | **Sudden Grip** | Any Even Clash or Parry drops the loser to 0 Grip (Slipped). Pin beats halve (15 f). |
| 0:30.00 | **Bell** | Bout ends instantly, even mid-pin. Winner: higher Grip (by ≥ 3) → otherwise more frames with the tip past center line → otherwise **draw**. |

### 4.8 Grip, anti-mash, anti-stall `PROPOSED [TUNE]`
- Grip 0–100, starts at 100 (style-dependent, §11.3).
- **Fumble:** a swipe that arrives while the buffer is already full costs 3 Grip and replaces the buffered swipe. Mashing drains you into **Slipped** (0 Grip → 60 f lockout, only Tuck allowed, first 30 f vulnerable). Starting a move you can't afford also Slips you, and the move is cancelled. While Slipped, a Tuck swipe only lowers the thumb (smaller contact radius for 6 f); it doesn't move or cost Grip.
- **Stall rule:** 3 Retreats without your tip crossing the center line triggers a **Slip Warning**: Grip regen becomes −5/s until you cross center.

### 4.9 Winning a match — `DECIDED D2`: **player-selectable**, single bout or best-of-3
Format is a match setting: **Bo1** (≈ 30 s) or **Bo3** (≈ 1–1.5 min). Between bouts in Bo3: 1.5 s reset with a replay of the finishing moment.
- **vs AI:** the player picks. **Challenge a Friend:** the challenger picks; it travels in the link (`/f/<room>?fmt=1|3`) and is shown before accepting.
- **Quick Match:** preference Bo1 / Bo3 / **Any (default)**. Two queues; *Any* joins both. After 10 s with no match, the player is offered the other format (C18 bot offer still applies at 20 s).
- **Trophies** `[TUNE]`: Bo1 win +18 / loss −12; Bo3 win +30 / loss −20, so neither format is a faster way to farm trophies.
- The sim stays per-bout. The match layer counts bouts. Replays and the server verifier carry `format`.

### 4.10 Events emitted by the sim
`moveStart, cancel, fumble, hitNudge, hitPress, clashEven, parry, whiff, slip, stallWarning, pinRingOn/Off, pinLanded, beat, kickOut, kickOutMiss, reversal, gritReady, gritUsed, phaseChange, bell, boutEnd`, each stamped `(frame, player)`. Presentation de-duplicates by `(frame, type, player)` so rollbacks never double-fire effects.

---

## 5. Controls & gesture recognition

### 5.1 Mapping `PROPOSED`
| Gesture | Action |
|---|---|
| Swipe up / down / left / right, short | Jab / Tuck / Step L-R |
| Same, long | Lunge / Retreat / Flank L-R |
| Swipe into an incoming attack | Counter (automatic substitution, §4.3) |
| Tap anywhere, or swipe down, while pin ring is lit | Pin |
| Flick up while pinned | Kick-out |

Desktop and accessibility input: **WASD/arrows** = direction, **hold Shift** = long tier, **Space** = pin / kick-out. Mouse drag behaves like touch.

### 5.2 Recognizer spec (latency-first) `PROPOSED [TUNE]`
- **Gesture zone:** the whole screen except a 24 px edge margin (iOS back-swipe, Android nav). `touch-action: none; overscroll-behavior: none`.
- Distances are in **mm-equivalent** (`px / devicePixelRatio`, normalized by `screen.width` CSS px to a 70 mm reference phone width) so feel is consistent across phones.
- **Commit direction at 4 mm** of travel. The **half** move starts *immediately* (no waiting for release).
- **Upgrade to full:** if travel passes 11 mm while the half move is still in startup frames 1–3, it becomes the full move (the full move's remaining startup applies). This hides the half/full decision latency.
- **Tap:** < 4 mm travel and < 180 ms. **Flick:** > 6 mm up within 120 ms.
- Direction = nearest cardinal of the travel vector (±45°). No diagonals: readable and parry-matchable.
- Each frame's input packs into **1 byte**: `dir(3) | tier(1) | level(3) | tap/flick(1)`. Netcode and replays carry these bytes.
- **Left-hand mode** (settings): mirrors lateral presentation so the near-side thumb matches the playing hand.

---

## 6. Camera & presentation

### 6.1 Camera angle — `DECIDED D1`: **player-selectable**, both A and B ship
The camera is a player setting (Settings → Camera, also offered once in onboarding). **Default: B Side Profile** (D7). A Over-the-Knuckle is the alternative. Each player picks their own camera; it is never synced online and never affects the sim (presentation-only, C4).
Exact preset framings are still being explored (see §12.1 look-dev); A and B below are the two families.
- **A (selectable alternative):** portrait view from behind and above your own hand, about 50° pitch. Your thumb at the bottom, the opponent's at the top, like looking down at a real thumb war.
  *Why:* matches real thumb wrestling; **swipe up = toward the opponent** is literal; portrait fits one-handed phone use; height (who's on top) reads through scale, shadow and occlusion.
- **B (default):** side-profile 2.5D, like Street Fighter. Portrait stays the primary orientation (pillar: one-handed); B frames wider in portrait and fills the screen in landscape. Onboarding teaches B's swipe mapping first. Trade-offs: "up" no longer means "toward the opponent", and lateral flanks read less clearly.

**Input is view-relative** (§5.1): the recognizer maps screen swipes to sim directions per camera, so the 1-byte input stays camera-independent.

| Sim action | Camera A swipe | Camera B swipe (you on the left) |
|---|---|---|
| Toward the opponent (Jab / Lunge) | up | right |
| Away from the opponent (Tuck / Retreat) | down | left |
| Lateral step (Step / Flank L-R) | left / right | up = far side, down = near side |

Left-hand mode mirrors B (you on the right, toward = left). Quality gate addition (§16): both cameras get playtest screenshots, onboarding is completed in both, and readability must pass in both. Bots and balance are unaffected.

### 6.2 Dynamic camera (presentation only)
Gentle follow of the contact midpoint. Push-in on Pin. Short dutch tilt and kick on a Parry. Slow orbit and zoom on the bout winner. Never moves during the first 4 f after any input, to protect readability.

### 6.3 Readability rules `LOCKED`
- Tip position always shown by a contact shadow disc. Height is shown by shadow size and offset.
- Team rim-light colours: **you = teal, opponent = coral**. Cosmetics may never override them.
- Startup frames have a visible **anticipation pose** (wind-up). Lunge wind-up is bigger than Jab's.
- Pin ring, kick-out arc and Grip bars are colour-blind-safe (shape and motion coded, not colour alone).

---

## 7. Game feel spec

Effect tiers follow the studio `game-feel` skill (small / medium / large). **Hit-stop is a sim state** (both peers freeze identically), but shake, particles and flashes are presentation only.

| Event | Tier | Sim hit-stop | Presentation |
|---|---|---|---|
| Jab Nudge | small | — | 4 sparks, thud SFX, 2 px nudge on target |
| Lunge Press | medium | 5 f | trauma 0.4, squash on target thumb, grunt SFX, Grip chunk flies off |
| Even Clash | medium | 4 f | trauma 0.35, white flash at contact, knuckle-crack SFX |
| Parry | large | 6 f | trauma 0.7, slow-mo 0.3 s, crowd "ooh", winner glint |
| Pin landed | large | 8 f | camera push-in, ring slam, crowd rise, announcer "ONE…" |
| Kick-out | large | 6 f | burst, rope-twang SFX, crowd roar |
| Reversal | large | 10 f | full "big moment" freeze + slow-mo, announcer callout |
| Bout won | large | 30 f | Sakurai-style "stop for big moments": freeze, zoom, confetti, chant |
| Slipped | medium | — | sweat-drop VFX, purple Grip bar, wobble |

The exact hit-stop frame counts above are `[TUNE] [VERIFY:D1–D3]` against the Sakurai and "Juice it or lose it" analyses.

**Audio identity:** wooden tabletop-arena acoustics, crowd bed, original announcer voice (counting, callouts, the chant). All SFX are original (procedural base plus recorded foley from the local machine).

---

## 8. AI opponents

Bots play through the **same sim and the same 1-byte inputs** as humans. They only perceive what a human could see (no reading the opponent's input before its startup is visible), with a human-like reaction delay. That makes bot balance data valid for human balance.

| Bot | Archetype | Strength | Built-in weakness |
|---|---|---|---|
| **Coach** | Onboarding tutor | Scripted to teach (§10) | Deliberately beatable |
| **The Hustler** | Mind games / bait | Feints, baits Counters, punishes whiffs | Slow raw reactions (300–380 ms) |
| **Lightning** | Fast reaction | Reacts to Lunges (190–240 ms), parries often | Weak to Jab pressure and feints |
| **The Professor** | Pattern reader | Order-2 Markov model of your swipe sequences; counters your most likely next move after ~5 s | Beaten by varied, unpredictable play |

Mapping these archetypes to Laugh's theory of player types is `[VERIFY:D5]`. Difficulty tiers scale reaction delay, mistake rate and Grip discipline. Bots use **utility scoring** over candidate moves every 4 f (studio `ai-behavior-trees-utility-ai` skill).

---

## 9. Modes, flows & screens

**Screens:** Load → Home → (Quick Match | Friend | vs AI | Shop | Trophy Road | Settings) → Match flow.

**Match flow:** matchmaking/lobby → **chant intro** (≈ 3 s, hides connection setup) → bout(s) → result (trophies, coins, Grit/stat highlights) → **Rematch** (one tap) or Home.

**Challenge a Friend:** tap → link generated (`/f/<room>`) → native share sheet. Opening the link drops the friend straight into the chant intro: no account, no menus.

**Quick Match:** trophy-band matchmaking (±150, widening by 50 every 5 s), per format queue (Bo1 / Bo3 / Any, §4.9). After 20 s it offers "Fight a bot while you wait" without leaving the queue (C18).

**Settings:** camera (A / B), default match format, sound / music / announcer volumes, haptics (where supported), left-hand mode, reduced motion, coaching bar on/off, show input trail.

---

## 10. Onboarding (just-in-time)

- **First launch goes straight into Match 1 vs Coach.** No menus, no tutorial screen.
- **Coaching bar:** a slim, non-blocking top banner that appears *only* when a mechanic applies:
  1. "Swipe **up** to lunge!" (when in range) → 2. "Swipe **sideways** to dodge!" (Coach winds up a Lunge) → 3. "They're open — **tap** to PIN!" (ring lit) → 4. "**Flick up** to kick out!" (Coach pins you once) → 5. "Meet their lunge with a swipe to **counter**" (match 2) → 6. "Watch your **Grip**" (match 3).
- Each tip retires after it is performed correctly twice. **Spaced recall:** if a mechanic is missed 3 times in a later match, its tip shows once more. After 3 matches the bar retires for good (re-enable in settings).
- Grounded in Hodent's *Gamer's Brain* principles `[VERIFY:D8]`: one new concept at a time, learning by doing, feedback within 100 ms.

---

## 11. Progression, economy, cosmetics, styles

### 11.1 Trophies
Bo3 win +30, loss −20; Bo1 win +18, loss −12 `[TUNE]` (§4.9). Losses can't drop you below a Trophy Road tier floor in the first 3 tiers (beginner protection). Trophy Road milestones every 100 grant coins, cosmetics and style unlocks.

### 11.2 Grip Coins (earn-only)
Win 20, loss 8, first win of the day +50 `[TUNE]`. Shop prices 100–800. **No real-money purchases at 1.0** (C19).

### 11.3 Thumb Styles (sidegrades) `PROPOSED [TUNE]`, balance-gated (C16)
| Style | Unlock | +1 | −1 |
|---|---|---|---|
| Classic | start | — | — |
| Quick-Slip | 300 🏆 | Step/Flank S −1 f, displacement +10% | Pin beats +3 f (slower count) |
| Heavy Knuckle | 600 🏆 | Press and Parry inflict +6 Grip loss | Lunge/Flank whiff R +4 f |
| Trap Artist | 900 🏆 | Reverse-pin center zone 30% → 40% | Max Grip 85 |

### 11.4 Cosmetics at 1.0 (purely visual)
Launch set ≈ 24 items `[TUNE]`: knuckle wraps (6), thumb-tip masks incl. mini luchador (6), rings (4), nail art (4), impact trails (2), arenas (2). All produced by the local machine to the cosmetic spec in the work order. Cosmetics never change silhouette size, never cover the tip shadow, and never override team rim-light.

---

## 12. Art & audio direction

### 12.1 Direction — `DECIDED D3`: **"Inked Comic × Title Bout"** (full brief: [`ART_DIRECTION.md`](ART_DIRECTION.md))
**Look-dev scenes show style and camera only. Their hand placement, grip and thumb angles are placeholders and must not be used as pose reference;** G1 and the grip blockout define those.
Option 1's hands (warm ink outline, three hard cel tones, every crease drawn) staged in option 3's arena (hard overhead spot, dark crowd, bokeh, teal/coral rims, sweat). Target frame: [`../lookdev/moodboard/out/board-mix.png`](../lookdev/moodboard/out/board-mix.png).

*How we got here:*
CD direction (2026-12-18): no realism. Slightly cartoonish, animated, not mechanical. Blend three CD references: **R1** line-art hand (how much detail: creases, nail, knuckles), **R2** cartoon thumbs-up (soft cartoon shading/texture), **R3** a thumb-wrestling game (masks on thumbs, ring, crowd; its execution is the "too amateur" floor). Three options are on the mood board ([`../lookdev/moodboard/out/contact-sheet.png`](../lookdev/moodboard/out/contact-sheet.png)): **1 Inked Comic**, **2 Soft Vinyl Toy**, **3 Painted Title Bout**. The CD chose a mix of 1 and 3.

*Earlier proposal, kept for history:*
Stylized, chunky, soft-vinyl / clay hands with warm subsurface tint. The two interlocked hands sit **inside a miniature wrestling ring** (ropes, turnbuckles, canvas) under a single hot overhead spotlight, with a dark bokeh crowd. Playful, readable at thumbnail size, and cosmetics pop on it.
*Realistic hands:* **rejected by the CD** after look-dev (they read as mechanical and mannequin-like).

### 12.2 Palette and lighting
See ART_DIRECTION.md §4–5: one hard warm overhead spot, cool crowd fill, team rims as a fresnel shader term, toon 3-step ramp, ink `#4a2618`, ACES, bloom on VFX only.

### 12.3 Asset list (1.0)
2 hand variants (skin-tone selectable via material params, at least 6 tones) · ring arena · 2 alt arenas · 24 cosmetics · VFX textures (sparks, sweat, ring, arc) · UI icon set · audio pack (§7). Full specs in the work order.

### 12.4 Rig contract `LOCKED once D1/D3 signed` — the art/code handshake
- One skinned mesh per hand, glTF 2.0 binary (`.glb`), Y-up, metres, origin at the wrist.
- Bones (exact names): `wrist → thumb_cmc → thumb_mcp → thumb_ip → thumb_tip(end)`, plus `index_*`, `middle_*`, `ring_*`, `pinky_*` (3 each) for the interlocked grip pose.
- Thumb joint limits (degrees, provisional `[VERIFY:B1–B3]`): CMC flex/ext −20…+45, abd/add 0…+60, opposition 0…+45 · MCP flex 0…+55, ext 0…+10 · IP flex 0…+80, hyperext 0…+20.
- Required clips (for the non-thumb fingers and idle): `grip_idle`, `grip_tense`, `celebrate`, `defeat`. The **thumb is fully procedural** (IK to the sim tip), so no thumb clips are needed.
- Budgets: ≤ 12k triangles per hand (LOD1 6k), 1 material, ≤ 2 × 1024² textures (KTX2 after compression).
- Cosmetic attachment sockets (empties): `socket_tip`, `socket_nail`, `socket_ring`, `socket_wrap`.

Until final hands arrive, the client uses procedural stand-in hands that honour this exact contract, so integration is a file swap.

---

## 13. Technical architecture

### 13.1 Stack `PROPOSED`
TypeScript everywhere · Vite · **three.js (WebGL2)** + `CCDIKSolver` · **Preact** for menu screens, DOM overlay HUD · Web Audio · PWA (service worker, manifest) · **Cloudflare Workers + Durable Objects (SQLite)** for backend · WebRTC DataChannels · Vitest + fast-check + Playwright.

### 13.2 Repository layout (npm workspaces under `games/thumb-war/`)
```
packages/sim      pure deterministic fight sim (fixed-point, zero deps) — the source of truth
packages/input    gesture recognizer → 1-byte frame inputs
packages/net      rollback session, transports (WebRTC, loopback, lossy-sim), checksums
packages/bots     bot brains (utility AI) on the sim API
apps/client       renderer, UI, audio, PWA
apps/server       Worker: matchmaking DO, room/signaling DO, player DO, result verifier
tools/            balance-sim CLI, replay viewer, frame-data table generator
assets/           final art/audio delivered by the local machine (+ asset-manifest.json)
docs/             this bible, work order, research outputs
```

### 13.3 Data contracts
- `Input = uint8` per player per frame.
- `Replay = { simVersion, seed, styleP1, styleP2, inputs: Uint8Array[2][frames] }`. Can be re-simulated anywhere.
- `Checksum = fnv1a(state)` every 30 f.

### 13.4 Backend (all free tier, §14)
`MatchmakerDO` (queue per trophy band) · `RoomDO` (signaling: SDP/ICE relay, short-lived) · `PlayerDO` (SQLite: trophies, coins, inventory, onboarding flags) · Worker route `/verify` (replays and validates results) · TURN credentials minted per match by the Worker.

**Identity:** anonymous device account (random ID + secret in IndexedDB). Optional "backup code" to move devices. No email, no PII.

---

## 14. Online: netcode, matchmaking, anti-cheat

- **Transport:** WebRTC DataChannel `{ ordered: false, maxRetransmits: 0 }`. Each packet carries the last 8 frames of inputs (redundancy beats retransmits) plus an ack.
- **Rollback:** input delay 2 f (adaptive 1–3 by RTT), max rollback 8 f. Beyond that, time-sync slows the leading peer by up to 2% to converge. Desync check every 30 f; on mismatch, abort and upload both replays for diagnosis.
- **NAT:** STUN `stun.cloudflare.com` (free); **TURN Cloudflare Realtime** fallback (1,000 GB/month free tier as of 2026-12; each bout ≈ 0.3 MB relayed).
- **Signaling:** RoomDO over WebSocket, about 10–20 messages per match (fits 100k requests/day ≈ 5k+ matches/day).
- **Anti-cheat:** P2P means clients can lie about results. Both peers submit replays. The Worker **re-simulates** (≈ 1,800 frames; cheap) and awards trophies only from the verified outcome. Mismatched submissions award nothing and flag the account. Sanity limits: inputs must be valid bytes, ≤ 1 non-empty input per frame.
- **Disconnects:** 3 s grace with a "reconnecting" overlay (the sim freezes for both). After that the remaining player wins (no trophies lost by the victim of a disconnect within the first 5 s).

---

## 15. Performance, accessibility, platform

### 15.1 Budgets `PROPOSED`
Target devices: iPhone 11+, Pixel 6a, Galaxy A54-class. 60 fps · ≤ 60 draw calls · ≤ 80k triangles on screen · ≤ 64 MB GPU memory · initial download ≤ 4 MB (JS ≤ 350 KB gz excluding three.js; three.js tree-shaken) · interactive ≤ 3 s on 4G.

### 15.2 Platform specifics
iOS Safari: audio unlock on first touch, no Vibration API, `100dvh` layout, PWA install prompt via instructions. Android Chrome: install prompt, haptics. Landscape: letterboxed portrait.

### 15.3 Accessibility
Reduced motion (no shake/flash, calmer camera), colour-blind-safe cues, captions for announcer callouts, left-hand mode, keyboard play on desktop, vs-AI "Assist" mode (wider kick-out zone, longer windows; never in ranked).

### 15.4 Privacy and telemetry
No third-party analytics. Optional anonymous aggregate funnel counters stored in PlayerDO (onboarding steps, bout length), used for §3 targets.

---

## 16. Quality gates & testing

1. **Sim unit + property tests:** every move's frame data, every rule in §4. Property tests: no NaN/overflow, tips stay in reach discs, bouts always end by frame 1800.
2. **Determinism:** golden replays whose checksums must match in Node, Chromium and WebKit (Playwright) on every commit.
3. **Netcode harness:** two headless clients over a lossy loopback (RTT 20–200 ms, jitter 0–40 ms, loss 0–5%): 1,000 bouts, 0 desyncs; rollback depth histogram within budget.
4. **Balance gate:** 20k bot-vs-bot bouts across all archetypes and styles: median bout 15–25 s; each style pair 45–55%; no single move > 35% of winning finishes.
5. **Playtests (Playwright):** real touch and keyboard input on the client: onboarding completes, every screen reachable, pin/kick-out/reversal reachable, active-gameplay screenshots, zero console errors, canvas non-blank.
6. **Visual review:** screenshots from active fights reviewed against §12 direction, compared to the target references.
7. **Perf:** frame-time capture in Playwright (software GL is a floor, not a target) plus **real-device checks by the CD** on each preview build.
8. **Security review** of the Worker (validation, rate limits, replay verifier) before launch.

---

## 17. Open decisions for the Creative Director

| ID | Decision | Recommendation | Blocks |
|---|---|---|---|
| ~~D1~~ | Camera | **DECIDED:** player-selectable, A and B (§6.1); preset framings still being explored | — |
| ~~D2~~ | Match format | **DECIDED:** player-selectable, Bo1 or Bo3 (§4.9) | — |
| ~~D3~~ | Art direction | **DECIDED:** Inked Comic × Title Bout (ART_DIRECTION.md) | — |
| ~~D7~~ | Camera presets that ship | **DECIDED:** Side Profile = default play camera; Over-the-Knuckle = selectable alternative; Hero Low Angle + Ringside Broadcast = intros, replays, win screen only | — |
| ~~D4~~ | Name | **DECIDED:** "Thumb War". Trademark check before public launch | — |
| D5 | Cloudflare account | **DEFERRED** by the CD: create the free account later, needed at P2 for previews | public previews, TURN |
| **D6** | Real-money monetization at 1.0 | **none** | economy |
| **D8** | Clash timing (§4.5): does *move start* or *active start* decide a Parry? | **move start** (Counters work on reaction) | P2 feel tuning |
| **D9** | Late-bout Grip (§4.7): keep "regen stops" in Sweaty Palms? | **keep for now**, tune pins/kick-out first, decide on the phone in P2 | P2 feel tuning |

---

## 18. Build order (final quality, dependency order)

No throwaway prototypes (C1). Each phase ships production code and ends at a gate.

| Phase | Where | Delivers | Exit gate |
|---|---|---|---|
| **P0 Research** | local (parallel) | Video analyses A–D (work order) | Reports committed to `docs/research/` |
| **P1 Core sim** ✅ | cloud | `packages/sim`, frame data, bots v1, balance CLI | §16.1, §16.2, balance gate draft (2026-12-18: all three met) |
| **P2 Feel** | cloud + CD phone | input recognizer, renderer with stand-in hands (rig contract), camera, feel spec, vs-AI mode, preview deploy | CD signs off feel on a real phone |
| **P3 Online** | cloud | signaling, rollback, TURN, friend links, quick match | §16.3 |
| **P4 Meta** | cloud | accounts, trophies, coins, shop, verifier | security review |
| **P5 Content** | local → cloud | final hands, arenas, cosmetics, VFX, audio integrated | visual review, perf budgets |
| **P6 Ship** | cloud + CD | onboarding polish, accessibility, PWA, launch checklist | all §3 targets green → public launch (CD approval) |

---

## 19. Cloud / local division of labour

Principle: **the local machine does only what the cloud can't** (it has the videos, Blender, asset generation tools, AGY and real devices). Everything else stays in the cloud.

| Work | Cloud (this repo, Claude) | Local (AGY + local Opus) |
|---|---|---|
| Design, code, tests, backend, CI, docs | ✅ all | — |
| Video analysis (videos live locally) | consumes reports | ✅ runs jobs A–D |
| 3D hands, arena, cosmetics (Blender) | specs + rig contract, integrates | ✅ produces `.glb` |
| 2D art, icons, concept sheets (image gen) | specs + prompts | ✅ generates |
| Audio recording / generation | specs | ✅ produces |
| Real-device feel checks | preview builds | ✅ CD plays on phone |
| Slow-mo reference capture (v0 §7E) | spec | ✅ CD records (optional, high value) |

**Handoff protocol:** the local machine commits outputs to the same repo on its own branch (`local/<topic>`): research to `games/thumb-war/docs/research/`, assets to `games/thumb-war/assets/` with `asset-manifest.json` entries. Raw videos and large source files stay local (never committed). The cloud session merges and integrates.

---

## 20. Risk register

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Feel needs more iteration than planned | High | High | Tuning knobs exposed in a dev panel; bot sims; preview builds for the CD every phase |
| iOS Safari quirks (touch, audio, WebRTC) | Med | High | WebKit in CI; early device checks in P2 |
| Cross-engine determinism bugs | Med | High | Fixed-point sim; golden replays in 3 engines on every commit |
| Free-tier limits hit at scale | Low (at launch) | Med | DO only for low-frequency messages; P2P gameplay; limits monitored; no auto-upgrade to paid |
| NAT traversal failures | Med | Med | TURN fallback; connection diagnostics screen |
| Scope creep (styles, cosmetics) | Med | Med | Balance gate; 1.0 cosmetic cap; 1.1 parking lot |
| Name / trademark conflict | Unknown | Med | D4 check before public launch |

---

## 21. Research traceability

Which local analysis job (work order) feeds which section of this bible:

| Job | Source videos | Feeds |
|---|---|---|
| G1 Grip geometry + grip blockout | WTWC ×2, TWF match, Howcast, "Exposed" | §4.2 space model, §12.4 rig, camera framing |
| A1–A3 Real thumb wrestling | WTWC ×2, Howcast, "Exposed", TWF match | §4 rules, moves taxonomy, §4.7 pacing, §9 chant, §11.4 cosmetics, §12 arena |
| B1–B3 Biomechanics | AnatomyApp, Ebraheim, JJ Medicine | §4.2 reach, §12.4 joint limits, anticipation poses |
| C1–C4 Pinning/stamina/reversals + Thumb Fighter | WWE 2K25/26 ×3, Thumb Fighter | §4.6 pin/kick-out numbers, §4.8 Grip, competitor gaps |
| D1–D8 Feel, players, rollback, onboarding | Sakurai ×3, Juice it, Core-A ×3, Hodent | §7 hit-stop, §4.3 frame data, §8 bots, §14 netcode, §10 onboarding |

---

## 22. Decision log

| Date | ID | Decision | By |
|---|---|---|---|
| 2026-12-18 | C1–C22 | Challenge review of blueprint v0 (§2) recorded as PROPOSED | Lead dev |
| 2026-12-18 | — | Real-time + rollback, 30 s cap, mobile browser, $0 budget | LOCKED (from v0, CD) |
| 2026-12-18 | D1 | Camera is player-selectable: A (Over-the-Knuckle, default) and B (Side-Profile); view-relative input | CD |
| 2026-12-18 | D2 | Match format is player-selectable: Bo1 or Bo3; trophies scaled per format | CD |
| 2026-12-18 | D3 | Realistic look rejected; direction is "slightly cartoon". Three mood-board options produced | CD (narrowed) |
| 2026-12-18 | D3 | Art direction: mood-board options 1 + 3 mixed ("Inked Comic × Title Bout"); ART_DIRECTION.md written | CD |
| 2026-12-18 | D4 | Name: "Thumb War" | CD |
| 2026-12-18 | D7 | Side Profile is the default play camera; Over-the-Knuckle selectable; Hero + Broadcast for intros/replays | CD |
| 2026-12-18 | D5 | Cloudflare account deferred to later (needed by P2) | CD |
| 2026-12-18 | — | P1: space model corrected, bases ±1000 → ±600 (tips could never touch); `[VERIFY:G1]` still applies | Lead dev |
| 2026-12-18 | — | P1 tuning pass 1: Grip costs Jab 6→4, Lunge 18→13, Retreat 8→6, Step 5→4, Flank 12→9, Counter 10→7, Pin 15→5 (balance runs A/B) | Lead dev (`[TUNE]`) |
| 2026-12-18 | — | P1 clarifications: same-direction full swipe = upgrade not cancel; taps buffer like swipes; pin resolves when its 6 startup frames end; reverse pin (b) = Parry drops the Lunging attacker to 0 Grip; unaffordable move = Slip; Slipped Tuck only lowers the thumb; extra events `cancel, fumble, stallWarning, kickOutMiss` | Lead dev |
| 2026-12-18 | D8 | OPEN: Parry timing by move start (built, recommended) vs active start (bible text) | CD to decide |
| 2026-12-18 | D9 | OPEN: late-bout Grip regen; measured (run C), recommended keep for now | CD to decide |
