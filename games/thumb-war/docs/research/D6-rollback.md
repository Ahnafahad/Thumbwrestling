# D6 · Rollback Parameters

> **Standard Preamble:** This analysis is based on `D:\labs\tw-research\videos\oZCkPK_9O50.mp4`. Every claim cites the timestamp (`mm:ss`) where it is observable or stated. **OBSERVED** facts (from transcript and sampled frames) are separated from **INTERPRETATION**. Anything not shown or stated in the video is marked as **not stated** or **not observable**. Copyrighted characters, logos, UI art, and music are not described for copying; only mechanics and principles are documented.

---

## Video & Method

- **Source video:** `D:\labs\tw-research\videos\oZCkPK_9O50.mp4` (duration ~43 s, `00:00`–`00:42`; titled on-screen *"WHY ROLLBACK NETCODE IS BETTER"*).
- **Method:** Extracted the complete audio transcript (`00:00`–`00:42`) and inspected video frames sampled at `1 fps` (`00:00`–`00:42`, medium resolution) to verify all on-screen text, timeline diagrams, and side-by-side animations.

---

## Rollback Concepts & Numbers

### Observed

- **Example latency (`00:00`–`00:03`, `00:10`–`00:18`, `00:25`–`00:26`):** The video uses a **45 ms** delay between the local player ("YOU") and the remote opponent ("THEM"), also labeled `45ms delay` along a discrete block-based timeline bar at the bottom of the screen.
- **Local responsiveness / zero local lag (`00:04`–`00:08`):** The narrator states: *"If the character you control has no lag and your move comes out before the input reaches your opponent, what does your opponent see?"* The local player's attack begins immediately on their screen before the input packet arrives at the opponent.
- **Out-of-sync failure mode (`00:09`–`00:19`):** If the opponent's client simply starts the attack 45 ms later when the input arrives, *"both sides are now 45 milliseconds out of sync, which is no good"* (`00:15`–`00:19`). On-screen red comparison boxes (`00:14`–`00:19`) show the local character already in full kick extension while the remote screen still shows the wind-up, ending with a red `X` (`00:19`).
- **Rollback / startup-skipping mechanism (`00:20`–`00:27`):** To resynchronize without delaying local input, *"When your opponent's side receives your input, it can just skip the first 45 milliseconds of your kick animation"* (`00:22`–`00:27`). By `00:26`–`00:27`, both screens display the same pose at the same time.
- **Numbers not stated / not observable:**
  - **Input delay in frames:** **not stated** as a frame count (only *"no lag"* on the local character is stated at `00:05`–`00:06`).
  - **Max rollback depth (frames):** **not stated**.
  - **Simulation / video frame rate (fps):** **not stated** (the timeline bar shows discrete frame blocks, but no fps number is given).
  - **Delay-based netcode:** **not stated** by name (the video only contrasts zero-lag local execution + animation skipping against playing the remote move 45 ms late).
  - **Time-sync / clock drift / packet redundancy / desync checks:** **not stated / not observable**.

### Interpretation

- At a standard 60 fps simulation rate, the video's `45 ms` one-way delay corresponds to roughly `2.7` frames (~3 frames) of rollback.
- The video presents the idealized conceptual core of rollback netcode (0-frame local delay + skipping missed startup frames on remote input arrival) rather than a full production parameter spec.

---

## Visual Artifacts & Tradeoffs

### Observed

- **Startup-skipping / choppiness (`00:28`–`00:33`):** The narrator addresses the primary visual concern: *"You might be thinking this could look weird or choppy. But at full speed, it's hard to tell."* A top/bottom comparison ("YOUR SCREEN" vs. "THEIR SCREEN") plays the kick at full speed (`00:28`–`00:33`), showing that skipping the first 45 ms of startup on the remote screen is barely noticeable in real-time motion.
- **Synchronization analogy (`00:34`–`00:42`):** The video compares this to joining a group singing *"Happy Birthday"* slightly late: *"you skip the first words of the song, so you'll be in sync and no one will notice."*
- **Other artifacts (hit-confirm rollbacks, movement teleportation, audio/VFX rollbacks, high-latency snapping):** **not stated / not observable**.

### Interpretation

- **Tradeoff:** Rollback prioritizes immediate local input responsiveness ("no lag") and synchronized game state over showing every startup frame of a remote player's move. For small latencies (like the video's 45 ms example), the missing startup frames are masked by full-speed motion. At higher latencies (not covered in the video), larger frame skips become visibly jarring—which is why production fighting games typically pair rollback with a small, bounded input delay.

---

## Comparison with Bible §14

Bible §14 (*Online: netcode, matchmaking, anti-cheat*) specifies:
- **Transport:** WebRTC DataChannel `{ ordered: false, maxRetransmits: 0 }`, carrying the last 8 frames of inputs + ack.
- **Rollback:** `input delay 2 f (adaptive 1–3 by RTT)`, `max rollback 8 f`, time-sync slowing the leading peer by up to `2%` to converge beyond that, and a desync check every `30 f`.

### Assessment

- **Contradictions with §14:** **None.**
- **Details:**
  - The video's `45 ms` delay example (~2.7 frames at 60 fps) fits well within §14's `8 f` max rollback budget.
  - While the video illustrates an idealized *"no lag"* (0 f) local input model (`00:05`–`00:06`), it is a 43-second conceptual explainer rather than a production spec. §14's adaptive `1–3 f` input delay (default `2 f`) is a standard production refinement that reduces the exact startup-skipping visual artifact shown at `00:28`–`00:33` over higher-jitter mobile/WebRTC connections.
  - Transport, packet redundancy (8 frames), time-sync (2%), desync checks (30 f), STUN/TURN, signaling, anti-cheat, and disconnect handling in §14 are **not stated / not observable** in the video.

---

```json
{
  "job": "D6",
  "video": "oZCkPK_9O50.mp4",
  "duration_s": 43,
  "concepts": [
    {
      "name": "Zero-lag local execution",
      "timestamp": "00:04-00:08",
      "summary": "Local player's move starts immediately without waiting for input to reach the opponent."
    },
    {
      "name": "State desync without rollback",
      "timestamp": "00:09-00:19",
      "summary": "If the remote client plays the move when the delayed input arrives, both sides remain out of sync by the network delay."
    },
    {
      "name": "Rollback / startup animation skipping",
      "timestamp": "00:20-00:27",
      "summary": "When the delayed input arrives, the remote client skips the elapsed startup portion of the animation so both sides match in real time."
    },
    {
      "name": "Perceptual masking at full speed",
      "timestamp": "00:28-00:42",
      "summary": "Skipping initial startup frames can sound/look choppy in theory, but at full speed for small delays it is hard to notice."
    }
  ],
  "numbers_stated": {
    "example_delay_ms": 45,
    "input_delay_frames": "not stated (described qualitatively as 'no lag' at 00:05-00:06)",
    "max_rollback_frames": "not stated",
    "fps": "not stated"
  },
  "visual_artifacts": [
    "Skipping initial startup frames on remote client ('weird or choppy' in theory, hard to tell at full speed for 45 ms, 00:28-00:33)"
  ],
  "contradictions_with_bible_s14": []
}
```
