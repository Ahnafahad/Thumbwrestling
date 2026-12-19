# D5 · Player Types → Bot Personalities

## Video & Method

- **Video analysed:** `videos/Qn6FHt2RCV0.mp4` — *Analysis: The Three Types of Fighting Gamers (Laugh's Theory)* by Core-A Gaming (`324.27 s` / `05:24`, `1920×1080`, `59.94 fps` / `60000/1001`).
- **Measurement method:**
  1. Extracted the full stereo audio track (`44.1 kHz` MP3) via `ffmpeg` and reviewed the complete spoken narration from `00:00` to `05:24`.
  2. Extracted `1 frame / 5 s` contact sheets (`640×360`, `5×5` tiles) across the entire video via `ffmpeg` to verify on-screen diagrams (including the 3-axis radar chart at `04:30`).
- **Scope note:** In accordance with `01-LOCAL-WORK-ORDER.md` §1.0, **OBSERVED** facts from the video are separated from **INTERPRETATION** for Thumb War, all claims cite `mm:ss` timestamps, unstated details are marked *not stated*, and only mechanics/principles are described.

---

## The Three Player Types

**Observed (`00:53–01:14`, `04:30`):**
The video presents a theory attributed to Korean fighting game veteran and Evo champion Ryan Ahn, aka **Laugh** (`00:53–00:57`). Rather than rigid silos, Laugh models players on a **3-axis radar chart** (`01:02–01:09`, `04:30`) where every player exhibits varying degrees of three attributes:

1. **The Brains** (*"scientific player"*, *"lab monster"*, *"brains-based player"*) — `01:11`, `01:18–02:06`, `04:10–04:16`
   - **Core trait:** Relies on preparation, training-mode lab work, hitbox/frame-data knowledge, and calculated risk-reward (`01:20–01:33`).
   - **Playstyle:** Seeks **option selects** that cover multiple possibilities in a single setup (`01:34–01:39`) and aims to have a concrete, optimal answer for every match state (`01:40–01:42`).
   - **Strength:** When well-prepared, delivers the most **consistent and efficient** path to bulldozing opponents (`02:01–02:06`).
   - **Weakness:** Because fighting games have virtually infinite scenarios (`01:43–01:49`), **unfamiliar situations** are frightening (`01:53–01:55`) and real-time play denies them chess-like time to analyze an unknown problem (`01:55–02:00`).

2. **The Heart** (*"emotional or feel-based player"*, *"heart-based player"*) — `01:12`, `02:07–02:42`, `04:16–04:21`
   - **Core trait:** Relies on intuition, emotion, and psychology (`02:07–02:10`).
   - **Playstyle:** Thrives on **mind games, baiting, conditioning, and heat-of-the-moment predictions** — i.e., making **reads** (*yomi*) (`02:11–02:21`). Engages in the **metagame** outside the raw mechanics to gain a psychological edge (`02:32–02:42`).
   - **Strength:** Exploits the Brains player's fear of unfamiliar situations (`02:28–02:32`) and wins via bold reads that ride the line between genius and foolishness (`02:22–02:27`).
   - **Weakness:**
     - **Refusing the bait (`04:16–04:21`):** Disciplined opponents who resist taking the obvious action the Heart player is trying to provoke neutralize their conditioning.
     - **High variance on missed reads (`02:22–02:27`):** Riding the line between genius and foolishness means guessed-wrong commitments leave them exposed.
     - **Execution floor (`02:43–02:46`):** Reads do not matter if the player drops their execution.
     - *(Raw reaction-time numbers for Heart are **not stated** in the video.)*

3. **The Body** (*"physical player"*, *"body-based player"*) — `01:13`, `02:50–03:27`, `04:22–04:28`
   - **Core trait:** Relies on physical capabilities — specifically **execution and reactions** (`02:50–02:58`).
   - **Playstyle:** Excels in fast-paced situations requiring tight timing and coordination (`03:08–03:12`), favoring difficult links, combos, and mechanical precision (`03:13–03:20`).
   - **Strength:** Superior **reaction speed** lets them punish moves even in tight situations where opponents assume they cannot react (`04:22–04:28`).
   - **Weakness:** A dedicated tactical weakness for Body is **not explicitly stated** in the video, other than the overarching point (`03:06–03:08`, `04:29–04:34`) that physical skill alone is incomplete without Brains and Heart. *(See below for Thumb War interpretation.)*

**Observed (`04:29–04:45`):** No player is 100% one type, but in short best-of-3 sets (`04:35–04:37`), quickly identifying an opponent's dominant archetype helps shape a winning counter-strategy (`04:37–04:45`).

---

## Mapping to Thumb War Bots (§8)

Bible §8 defines three competitive bots (plus **Coach**, the scripted onboarding tutor):

| Bible §8 Bot | Video Archetype | Mapping Verdict | Rationale |
|---|---|---|---|
| **The Hustler** | **The Heart** (`02:07–02:42`) | **Holds** | §8's *"Mind games / bait: feints, baits Counters, punishes whiffs"* maps directly to Heart's baiting, conditioning, and *yomi* reads (`02:11–02:21`). |
| **Lightning** | **The Body** (`02:50–03:27`) | **Holds** | §8's *"Fast reaction: reacts to Lunges (190–240 ms), parries often"* maps directly to Body's reaction speed and execution (`02:53–02:58`, `04:22–04:28`). |
| **The Professor** | **The Brains** (`01:18–02:06`) | **Partial / Mismatched** | Both represent the analytical archetype, and "beaten by varied, unpredictable play" mirrors Brains' weakness to unfamiliar situations (`01:43–02:00`). However, §8's implementation (*Order-2 Markov pattern reader*) is closer to mid-match **reading/adaptation** than Brains' core identity (*pre-computed frame data, least-risk/best-outcome math, and option selects*, `01:27–01:42`). |

---

## Bot Behaviour & Weaknesses

**Interpretation (grounded in Bible §4.3–4.8):**

### 1. The Professor (**The Brains**)
- **Behaviour so players *feel* the type:**
  - **Risk-minimizing discipline:** Favours safe, Grip-efficient moves (Jabs, Tucks, Steps); rarely throws raw, punishable Lunges unless the opponent is at low Grip or recovering. Never mashes into Fumble (`§4.8`).
  - **Option-select defense:** Uses well-timed Tucks/Steps at mid-range that beat both Jab and Lunge simultaneously (`01:34–01:39`), and immediately converts any opponent whiff into a frame-accurate Pin (`§4.6`).
  - **Pattern punishment:** Uses §8's Order-2 Markov model to shut down autopilot habits after ~5 s.
- **How it should be weak:**
  - **Unfamiliar sequences & tempo breaks (`01:43–02:00`):** When the player varies their rhythm, mixes cancel-feints (`§4.3`), or uses uncommon Step→Flank→Tuck chains that break Markov confidence, The Professor defaults to overly conservative, low-reward defensive options and struggles to adapt before the 30 s clock / Sweaty Palms (`§4.7`) forces a scramble.

### 2. The Hustler (**The Heart**)
- **Behaviour so players *feel* the type:**
  - **Feint-heavy baiting:** Frequently cancels Jab/Step/Tuck startup (frames 1–3, `§4.3`) into another move or a telegraphed Lunge to provoke premature Counters (`§4.5`), then punishes the 20 f Counter whiff with a Pin.
  - **Conditioning:** Repeats a rhythm (e.g., 2–3 Jabs or Steps) to train the player's expectation, then suddenly breaks the pattern with a Flank or delayed Lunge.
  - **High-stakes gambles:** Pushes harder during Sweaty Palms / Sudden Grip (`§4.7`) and actively fishes for Reversals (`§4.6`).
- **How it should be weak:**
  - **Refusing the bait (`04:16–04:21`):** Disciplined players who do not panic-Counter feints let The Hustler burn Grip on cancels (`+4 Grip` per cancel, `§4.3`) and expose themselves on over-committed reads.
  - **Slow raw reactions (`§8`, `300–380 ms`):** Cannot reliably reaction-Counter raw Lunges/Flanks unless it has already pre-read them.

### 3. Lightning (**The Body**)
- **Behaviour so players *feel* the type:**
  - **Razor-sharp reactions:** Consistently reaction-Counters Lunges (`12 f` S + `6 f` A = `300 ms` total, `§4.3`) within its `190–240 ms` window (`§8`), turning reckless heavy attacks into Parried 30 f stuns (`§4.5`).
  - **Crisp execution:** Instantly taps Pin the moment the ring lights (`§4.6`), hits high-accuracy Kick-outs, and threatens center-30% Reverse Pins when Grip > 50 (`§4.6`).
- **How it should be weak:**
  - **Unreactable Jab pressure (`§4.3`, `§8`):** Jabs (`4 f` S + `4 f` A = `133 ms` to active) are below human/Lightning reaction thresholds, forcing Lightning to guess rather than react.
  - **Feint-baited Counters (`§4.3`, `§8`):** Fast reflex triggers make Lightning bite on Jab/Step-cancelled Lunges or early feints, whiffing Counter (`20 f` vulnerable recovery, `§4.5`) for a clean Pin.

---

## Bible Contradictions & Recommendations

1. **Mismatch — The Professor's Brains identity vs. Markov-only spec (`§8`):**
   - **Issue:** Laugh's **Brains** is defined by *frame-data optimization, least-risk/best-outcome calculation, and option selects* (`01:27–01:42`), whereas §8 defines **The Professor** solely as an *Order-2 Markov pattern reader*. Pattern reading alone feels like adaptive *Heart* rather than *Brains*.
   - **Recommendation:** Keep the Order-2 Markov model in `packages/bots` (its weakness to varied play matches Brains' weakness to unfamiliar situations), **and** weight The Professor's utility AI heavily toward **low-risk, Grip-positive spacing, zero-Fumble discipline, and multi-threat defensive option selects** (e.g., Tuck/Step timings that cover both Jab and Lunge).

2. **Minor Gap — The Hustler's weakness framing (`§8` vs. `04:16–04:21`):**
   - **Issue:** §8 lists only *"Slow raw reactions (300–380 ms)"* as The Hustler's weakness. Laugh's **Heart** is primarily weak to **opponents who refuse to take the bait** and **high-risk missed reads** (`02:22–02:27`, `04:16–04:21`).
   - **Recommendation:** Keep the `300–380 ms` reaction band for gameplay balance, and ensure The Hustler's utility AI actually **over-commits to baits/reads and spends extra Grip on feint cancels** (`+4 Grip`, `§4.3`) so patient players feel rewarded for "not biting."

3. **Confirmation — Lightning's reaction band (`§8` vs. `§4.3`):**
   - **Result:** Confirmed. Lightning's `190–240 ms` reaction delay sits cleanly inside Lunge's `300 ms` (`12 f` S + `6 f` A) window and well above Jab's `133 ms` (`4 f` S + `4 f` A) window, making its §8 strengths and weaknesses mechanically sound.

---

```json
{
  "job": "D5",
  "video": "Qn6FHt2RCV0",
  "theory_source": "Ryan Ahn (Laugh), Core-A Gaming (00:53-01:14)",
  "player_types": [
    {
      "name": "The Brains",
      "aliases": ["scientific player", "lab monster", "brains-based player"],
      "timestamps": ["01:11", "01:18-02:06", "04:10-04:16", "04:30"],
      "core_traits": "Frame data, lab preparation, least-risk/best-outcome decisions, option selects",
      "strength": "Consistent, efficient bulldozing when prepared",
      "weakness": "Unfamiliar situations with no time to analyze in real time"
    },
    {
      "name": "The Heart",
      "aliases": ["emotional or feel-based player", "heart-based player"],
      "timestamps": ["01:12", "02:07-02:42", "04:16-04:21", "04:30"],
      "core_traits": "Mind games, baiting, conditioning, yomi reads, metagame",
      "strength": "Thrives on unfamiliarity and psychological reads",
      "weakness": "Opponents who refuse to take bait; high variance on wrong reads; execution floor"
    },
    {
      "name": "The Body",
      "aliases": ["physical player", "body-based player"],
      "timestamps": ["01:13", "02:50-03:27", "04:22-04:28", "04:30"],
      "core_traits": "Execution, timing, coordination, fast reactions",
      "strength": "Reacts to and punishes moves opponents assume are safe",
      "weakness": "Not explicitly stated in video; incomplete without Brains/Heart (04:29-04:34)"
    }
  ],
  "bot_mapping": [
    {
      "bot": "The Hustler",
      "type": "The Heart",
      "holds": true,
      "behaviours": ["Cancel-feints (frames 1-3) to bait Counters", "Rhythm conditioning before sudden Flank/Lunge", "Aggressive Sweaty Palms gambles and Reversal hunting"],
      "weaknesses": ["Patient defense that refuses to bite on feints (wastes Grip on +4 cancel tax)", "Slow raw reactions (300-380 ms) vs unconditioned Lunges"]
    },
    {
      "bot": "Lightning",
      "type": "The Body",
      "holds": true,
      "behaviours": ["Reaction-Counters Lunges/Flanks within 190-240 ms", "Instant Pin taps when ring lights", "High-accuracy Kick-outs and center-30% Reverse Pin threats"],
      "weaknesses": ["Unreactable Jab pressure (133 ms to active)", "Cancel-feints that trigger premature Counter whiffs (20 f vulnerable)"]
    },
    {
      "bot": "The Professor",
      "type": "The Brains",
      "holds": false,
      "notes": "Partial match: Markov pattern-reader fits 'beaten by varied play', but misses Brains' core identity (frame-data optimization, least-risk play, option selects).",
      "behaviours": ["Grip-positive spacing and zero-Fumble discipline", "Option-select Tucks/Steps covering Jab and Lunge", "Order-2 Markov counter-selection after ~5 s"],
      "weaknesses": ["Unfamiliar sequences and tempo breaks that lower Markov confidence", "Over-conservative play under Sweaty Palms clock pressure"]
    }
  ],
  "contradictions": [
    {
      "section": "8",
      "bot": "The Professor",
      "issue": "Defined solely as an Order-2 Markov pattern reader (closer to adaptive Heart reads) rather than Laugh's Brains (pre-computed frame data, least-risk math, option selects).",
      "recommendation": "Retain Markov model for unpredictability weakness, but add risk-minimizing utility weights and defensive option selects."
    },
    {
      "section": "8",
      "bot": "The Hustler",
      "issue": "Weakness lists only slow raw reactions (300-380 ms), omitting Heart's primary video weakness (opponents refusing bait / over-committed reads).",
      "recommendation": "Ensure Hustler utility AI commits to feint-cancel Grip costs and risky reads so disciplined non-biting play punishes it."
    }
  ]
}
```
