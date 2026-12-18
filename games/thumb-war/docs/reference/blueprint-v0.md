# Thumb War: Game Design & Engineering Blueprint

> **Status:** Pre-Production / Design Lock  
> **Target Platform:** Mobile-First Browser Game (PWA, expandable to iOS/Android via Capacitor)  
> **Budget:** $0 Cash Spend (Built using Google AI Pro, ChatGPT Pro, Lovable, and free-tier/open-source infrastructure)  
> **Next Scheduled Review:** December 25, 2026

---

## 1. Core Vision & Modes

A fast, intuitive, real-time mobile browser thumb-wrestling game played one-handed with your actual thumb. Zero app-store friction—players open a link and jump straight into a match.

* **Core Modes:**
  1. **Online Quick Match:** Global matchmaking with trophy-based pairing.
  2. **Challenge a Friend:** Instant shareable URL that drops two players into a live peer-to-peer room.
  3. **Play vs. AI:** 3 distinct AI personalities (Mind-Game/Bait Bot, Fast-Reaction Bot, Pattern-Reading Bot).
* **Design Evolution:** Initially explored as Simultaneous Turn-Based ("We-Go"), then pivoted to **Real-Time Combat** powered by WebRTC and Rollback Netcode to preserve live reflex mind games.

---

## 2. Controls: Pure Analog Swipes + Simple Pin Trigger

Controls are built around **4 directional analog swipes** with continuous distance scaling (**half-swipe** for micro-adjustments vs. **full-swipe** for deep, high-commitment lunges). Holding is kept completely out of open movement (reserved optionally for the clinch/pin hold).

| Gesture | Distance / Timing | Real-Time Action | Design Basis |
| :--- | :--- | :--- | :--- |
| **Swipe Up (Forward)** | Short / Full | Quick jab-lunge or deep forward bend from the base knuckle | Analog vector movement |
| **Swipe Down (Backward)** | Short / Full | Micro-tuck or full knuckle-pull retreat | Clean separation from pinning |
| **Swipe Left / Right** | Short / Full | Tight lateral sidestep or wide flanking sweep | *Infinity Blade* directional space |
| **Counter-Swipe (Opposite Angle)** | Timed to opponent's lunge | **Clash / Parry** — deflects opponent, drains their Grip, opens stun window | *Infinity Blade* directional parry |
| **Swipe Chain** *(e.g., L → R → Up)* | Rhythmic sequence | **Feint Combo** — faster transitions with a telegraphed finisher | *Infinity Blade* 3-hit chains |
| **Tap / Down-Slash on Target** | Manual choice during vulnerable window | **Commit to Pin Attempt** — high risk, high reward | *WWE 2K* manual pin commitment |

---

## 3. Combat Loop, Grip (Stamina) & WWE 2K-Inspired Pinning

Every move follows a readable 3-phase fighting-game cadence: **Anticipation (Lead-in) → Active Attack → Recovery (Vulnerable Window)**.

* **Grip Bar (Stamina) & Anti-Mashing:**
  * Heavy lunges, dashes, and counter-swipes consume **Grip**.
  * Frantic swipe-spamming burns Grip into a **Slipped (Winded)** lockout state (inspired by *WWE 2K26*'s purple stamina lockout), temporarily preventing counters and opening a prime Pin window.
* **The Simple 3-Step Pin Loop:**
  1. **Create the Opening:** Dodge a full lunge (catching Recovery) or drain the opponent's Grip via a Clash/Parry.
  2. **One-Action Pin:** When your thumb passes over a vulnerable opponent, a visual ring pulses—**Tap once** (or swipe down directly on them) to slam the Pin.
  3. **One-Flick Kick-Out:** The pinned player sees a moving timing arc and **flicks Up** inside the sweet spot before the count finishes. Lower Grip = smaller, faster sweet spot.
* **Reverse Pin (With Anti-Cheese Guardrails):**
  * Triggered *only* if: (a) the attacker goes for a reckless Pin while the defender still has >50% Grip and the defender nails the center flick, OR (b) the defender parries a full lunge while the attacker is in the Slipped/Winded state.
* **One-Time Comeback ("Resiliency"):**
  * Taking pressure fills a once-per-match **Grit Meter**, allowing a single dramatic last-millisecond escape from a near-impossible pin.

---

## 4. Hard 30-Second Match Cap

Matches are engineered to end naturally in **15–25 seconds** and strictly never exceed **0:30**.

| Match Clock | Phase | Automatic Rules |
| :--- | :--- | :--- |
| **0:00 – 0:15** | **Opening Clash** | Normal speed and Grip regen. Retreating 3+ times without crossing center triggers a **Slip Warning** (Grip drains instead of refilling — *Guilty Gear* Negative Penalty anti-stall rule). |
| **0:15 – 0:24** | **Sweaty Palms** | Grip stops regenerating; all lunges and clashes drain 1.5x Grip. |
| **0:25 – 0:30** | **Sudden Grip** | One clean clash breaks Grip instantly and pin countdown speed doubles. At **0:30**, match ends immediately—winner is determined by **highest remaining Grip** (or center-line control if tied). |

---

## 5. Onboarding, Progression & Cosmetics

### Just-in-Time (JIT) Onboarding
Grounded in Dr. Celia Hodent's *The Gamer's Brain* UX framework to avoid cognitive overload:
* **Live Contextual Coaching Bar:** A slim, non-blocking top banner slides in during Matches 1–3 only at the exact moment a mechanic applies (e.g., *"Swipe Left to dodge!"*, *"Nice! Keep dodging to drain their Grip."*, *"Tap now to PIN!"*), paired with glowing arrows and haptic pulses.
* **Spaced Recall:** If a beginner misses 3 dodges in a row in a later match, the bar briefly reappears once, then retires permanently once mastered.

### Dual Progression (Trophy Road + Grip Coins)
* **Trophies:** Skill-based progression with milestone rewards and beginner-friendly early matchmaking.
* **Grip Coins (Currency):** Earned every match and spent in the shop on **purely cosmetic gear** (knuckle wraps, championship rings, mini luchador masks, nail art, impact trails, custom arenas)—staying authentic to the World Thumb Wrestling Championships (WTWC) rule encouraging non-performance-enhancing thumb decoration.
* **Horizontal "Sidegrade" Styles:** Veterans unlock new tactical edges that carry a balanced **+1 advantage / -1 trade-off** so beginners on the Classic thumb always remain competitive:

| Thumb Style | Tactical Edge (+1) | Built-In Trade-Off (-1) |
| :--- | :--- | :--- |
| **Classic (Starter)** | Balanced speed, Grip, and pin window | No specialty gimmick — always tournament-viable |
| **Quick-Slip** *(Tier 2)* | Faster lateral half-swipes | Slightly slower pin countdown |
| **Heavy Knuckle** *(Tier 3)* | Higher clash impact (extra enemy Grip drain) | Slightly longer recovery on whiffed full lunges |
| **Trap Artist** *(Tier 4)* | Wider Reverse-Pin counter window | Smaller base Grip bar |

---

## 6. $0 Tech Stack & Architecture

* **Frontend & 3D Engine:** TypeScript + **Three.js** (stylized 3D hands with a 3-bone procedural thumb rig: `CMC`, `MCP`, `IP` joints).
* **Collision:** Deterministic custom 3-capsule TypeScript math (or `@dimforge/rapier3d-deterministic` WASM if full rigid-body physics are needed later).
* **Real-Time Multiplayer:** **WebRTC DataChannels** (UDP-style P2P to avoid TCP head-of-line blocking) paired with **GGPO-style Rollback Netcode**.
* **Hosting & Backend:** Static hosting on **Vercel / Cloudflare Pages** (free tier) + **Cloudflare Workers & Durable Objects** (free tier: 100k requests/day, 5 GB SQLite) for random matchmaking queues, Trophy Road, and cosmetic inventories.

---

## 7. Curated Video Training & Research Library

### A. Real Thumb Wrestling Moves, Pacing & Cosmetics
* **The World Thumb Wrestling Championships** (*Britclip*, 7:47) — http://www.youtube.com/watch?v=xyCXJSDTTSk
* **The World Thumb Wrestling Championships Is an Actual Thing** (*Inside Edition*, 1:34) — http://www.youtube.com/watch?v=GQi6caQ9ukI
* **How to Win at Thumb Wrestling** (*Howcast*, 1:17) — http://www.youtube.com/watch?v=Y17YCir0Ki8
* **How To Win At Thumb War (Exposed)** (*Rom*, 0:33) — http://www.youtube.com/watch?v=UvLzj6F4c_o
* **Vinnie Victory VS. Big Time TWF Thumber Summer** (*TWFref*, 3:31) — http://www.youtube.com/watch?v=sX57NNwIHPo

### B. Thumb Biomechanics (3-Bone Rig Constraints)
* **Biomechanics of the thumb: movements at the first carpometacarpal joint** (*AnatomyApp*, 0:34) — http://www.youtube.com/watch?v=ZafGjxQxe8I
* **Motions Of The Thumb - Everything You Need To Know** (*Dr. Nabil Ebraheim*, 5:18) — http://www.youtube.com/watch?v=b-05riM9YaI
* **Abduction vs. Adduction, Flexion vs. Extension and Opposition of the Thumb** (*JJ Medicine*, 2:06) — http://www.youtube.com/watch?v=P4WPk5mUr8I

### C. Pinning, Stamina, Reversals & Competitor Teardown
* **WWE 2K26 Controls - Everything You Need To Get Started!** (*Smacktalks*, 16:28) — http://www.youtube.com/watch?v=DMaOtKrPbAA
* **HOW TO DEAL WITH NEW STAMINA SYSTEM IN WWE 2K26** (*RoySzn Gaming*, 0:48) — http://www.youtube.com/watch?v=DKz3ohcCfSI
* **WWE 2K25 - How To Reverse EVERYTHING!** (*Fittest Gamers*, 9:02) — http://www.youtube.com/watch?v=LMmyEuaNbMA
* **THUMB FIGHTER | Mobile Games** (*EthanGamer*, 11:05) — http://www.youtube.com/watch?v=4cNUq7BmDmo

### D. Game Feel, AI Archetypes, Rollback & Onboarding UX
* **Breaking Down Attack Animations** (*Masahiro Sakurai*, 3:35) — http://www.youtube.com/watch?v=LewXWM7HDd8
* **Stop for Big Moments!** (*Masahiro Sakurai*, 4:19) — http://www.youtube.com/watch?v=OdVkEOzdCPw
* **Eight Hit Stop Techniques** (*Masahiro Sakurai*, 5:32) — http://www.youtube.com/watch?v=tycbMSjDDLg
* **Juice it or lose it** (*Martin Jonasson & Petri Purho*, 15:38) — http://www.youtube.com/watch?v=Fy0aCDmgnxg
* **Analysis: The Three Types of Fighting Gamers (Laugh's Theory)** (*Core-A Gaming*, 5:25) — http://www.youtube.com/watch?v=Qn6FHt2RCV0
* **Analysis: Playing, Fast and Slow** (*Core-A Gaming*, 15:40) — http://www.youtube.com/watch?v=g4-EyNJhcQ8
* **What is a ROLLBACK? Live or die by latency.** (*Core-A Gaming*, 0:43) — http://www.youtube.com/watch?v=oZCkPK_9O50
* **The Gamer's Brain, Part 2: UX of Onboarding and Player Engagement** (*Celia Hodent / GDC*, 57:09) — http://www.youtube.com/watch?v=Paf6B1jleCo

### E. Custom 15-Minute Slow-Mo Reference Pack (DIY @ 120 fps)
Record on a stationary phone against a dark table to extract exact frame data (and optionally run through **Google MediaPipe Hand Landmarker** to export JSON joint curves):
1. **Isolated Range-of-Motion Sweeps** (Half vs. Full Up, Down, Left, Right) from Top-Down and Side-Profile angles.
2. **6 Core Exchanges** (Fake-out lunge, low knuckle-tuck dodge, wide flank, clash, overhead pin slam, wriggle kick-out).
3. **5 Live 30-Second Sparring Rounds** to validate human reaction times and camera readability.

---

## 8. Verified Open-Source GitHub Repositories

| Module | Repository | License | Purpose |
| :--- | :--- | :--- | :--- |
| **3D Rigged Hand** | [PabloMesquida/the-hand](https://github.com/PabloMesquida/the-hand) | CC0 / MIT | Ready-to-use `hand.glb` with clean `thumb_01..03` bones and procedural Three.js bending. |
| **Inverse Kinematics** | [mrdoob/three.js (`CCDIKSolver`)](https://github.com/mrdoob/three.js/blob/dev/examples/webgl_animation_skinning_ik.html) | MIT | Built-in Three.js IK solver with per-bone min/max anatomical angle limits. |
| **Video Hand Tracking** | [google-ai-edge/mediapipe-samples-web](https://github.com/google-ai-edge/mediapipe-samples-web) | Apache-2.0 | Synchronous `VIDEO` mode 21-point 3D hand landmark extraction. |
| **Pose-to-Joint Solver** | [yeemachine/kalidokit](https://github.com/yeemachine/kalidokit) | MIT | Converts MediaPipe landmarks into Euler bone rotations (3-DOF thumb solver). |
| **Touch Gestures** | [pmndrs/use-gesture](https://github.com/pmndrs/use-gesture) | MIT | Continuous `movement`, velocity, and direction for half vs. full swipes (React & Vanilla JS). |
| **Touch Fallback** | [hammerjs/hammer.js](https://github.com/hammerjs/hammer.js) | MIT | Classic vanilla JS recognizer chaining (`tap` vs. `pan`). |
| **Deterministic Physics** | [dimforge/rapier](https://github.com/dimforge/rapier) | Apache-2.0 | `@dimforge/rapier3d-deterministic` WASM build (optional upgrade from custom 3-capsule math). |
| **Rollback Netcode** | [rameshvarun/netplayjs](https://github.com/rameshvarun/netplayjs) | MIT | Drop-in WebRTC `RollbackWrapper` designed for Three.js loops. |
| **Serverless P2P** | [dmotz/trystero](https://github.com/dmotz/trystero) | MIT | Zero-server WebRTC room creation and peer discovery for Friend Links. |
| **Minimal Rollback Ref** | [preyneyv/webrtc-pong](https://github.com/preyneyv/webrtc-pong) | MIT | Lightweight reference for unordered `RTCDataChannel` + ring-buffer rollback. |

---

## 9. Open Decision & Immediate Next Steps

* **Open Decision:** Lock in the primary camera angle:
  * **Option A:** Over-the-Knuckle (bottom thumb vs. top thumb, matching real-life thumb wrestling).
  * **Option B:** Side-Profile 2.5D (left thumb vs. right thumb, like *Street Fighter*).
* **Next Technical Step:** Define the `ThumbState` TypeScript schema (bone angles, Grip meter, Anticipation/Active/Recovery frame counters, and Pin state) and build Phase 1's local 2-thumb browser prototype.