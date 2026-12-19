# D8 · Onboarding Principles (`Paf6B1jleCo`)

## Video & Method

- **Source video:** `D:\labs\tw-research\videos\Paf6B1jleCo.mp4` (57:08 / 3,428.3 s; Celia Hodent, GDC 2016: *"The Gamer's Brain, Part 2: UX of Onboarding and Player Engagement"*).
- **Method:** Full-length audio transcription of the pre-extracted audio track (`Paf6B1jleCo.mp3`, `00:00–56:54`) using `faster_whisper` (`base.en`), cross-checked against 8 key slide frames extracted via `ffmpeg` (`02:20`, `07:35`, `19:45`, `27:35`, `38:05`, `44:45`, `46:50`, `49:10`) and inspected visually.
- **Comparison target:** `D:\labs\tw-research\games\thumb-war\docs\00-GAME-BIBLE.md` §10 (*Onboarding (just-in-time)*), plus §3 (*Experience targets*) and §9 (*Modes, flows & screens*).
- **Evidence standard:** Every claim cites a `mm:ss` timestamp from the talk. **OBSERVED** facts (spoken statements and slide text) are separated from **INTERPRETATION** (design rules and Bible §10 audit). Anything not present in the talk is marked *not stated*.

---

## Onboarding Principles

### 1. Perception is Subjective & Context-Dependent (`02:47–03:46`)
- **OBSERVED:** Perception is not a passive window to the world; it is a mental construct shaped by prior knowledge, expectations, and context (e.g., an ambiguous glyph read as `B` vs `13` depending on surrounding characters, or a floppy-disk "Save" icon having no inherent meaning to younger users without prior mental representation). Designers cannot assume players perceive an icon or signifier the same way developers do.
- **INTERPRETATION:** Abstract icons or insider fighting-game terms in a mobile onboarding banner will fail if the player lacks the prior mental model.

### 2. Working Memory Limits (~3 Items) & Cognitive Load (`04:16–04:45`, `15:56–16:46`, `18:47–19:26`)
- **OBSERVED:** Working memory temporarily stores and manipulates a very limited amount of information (`3 ± 1` items/chunks on average in learning mode) and is easily disturbed. Unfamiliar tasks carry much higher cognitive load than automated ones (e.g., learning to drive vs. singing while driving). In *Paragon* UX eye-tracking (`18:02–18:38`), a new player fighting minions while dodging attacks completely ignored a flashing red ability-upgrade prompt. Exceeding working memory causes challenge to feel like annoyance or failure, driving early churn (`18:47–19:21`).
- **INTERPRETATION:** During a fast 15–25 s Thumb War bout, tracking opponent motion, spacing, and input timing already approaches 3 cognitive items; any onboarding prompt must minimize extra mental load.

### 3. Selective Attention, Inattentional Blindness & No Divided Attention (`05:54–07:24`, `12:23–15:51`)
- **OBSERVED:** Attention works like a spotlight; unattended inputs are missed completely (*inattentional blindness*, e.g., Gorilla experiment `06:46`). Working memory has two slave systems—visuospatial and phonological—making two simultaneous tasks in the same channel nearly impossible, and multitasking degrades learning (`12:23–14:17`). In *Fortnite* UX eye-tracking (`15:05–15:33`), a player fighting zombies did not even look at an important top-of-screen alert telling him to repair the fort.
- **INTERPRETATION:** Placing a text banner at the top edge of the screen while the player's eyes are locked on center-screen thumb combat creates high risk of inattentional blindness.

### 4. UX Framework: Usability & GameFlow (`07:31–07:44`, `09:10–09:37`, `46:48–46:54`)
- **OBSERVED:** Slide `07:35` defines the UX Framework across two pillars:
  - **Usability:** Signs & Feedback, Clarity, Form Follows Function, Consistency, Minimum Workload, Error Prevention / Recovery, Flexibility.
  - **GameFlow:** Perceived Pacing (challenge, learning curve, surprises), Motivation (competence, autonomy, relatedness), Emotion (game feel, implicit motivation).
  - Onboarding (`09:10–09:37`) must remove barriers during *Discovery*, teach core mechanics during *Learning*, and provide meaningful goals/progression during *Immersion*.
- **INTERPRETATION:** A coaching bar only works if paired with clear Signs & Feedback, consistent gesture language, and forgiving Match 1 pacing.

### 5. Four Kinds of Affordances & Avoiding False Affordances (`19:32–26:10`)
- **OBSERVED:** Affordances reduce cognitive load because what is intuitive does not need to be learned (`19:32`). Slide `19:45` and `19:43–25:39` detail four types:
  - **Physical:** Enables physical action (button size, spacing via Fitts's law, comfortable mobile reachability `20:53–21:05`).
  - **Cognitive:** Enables knowing what to do (`form follows function`). False cognitive affordances (e.g., an axe in *Fortnite* that cannot chop trees `21:43–22:56`) mislead and frustrate players.
  - **Sensory:** Noticeability, discernibility, legibility, audibility (`23:04–24:49`, e.g., occluded respawn text or tiny corner markers players miss).
  - **Functional:** Ties usage to usefulness (e.g., HUD pinning `24:56–25:39`), avoiding 80/20 feature bloat.
- **INTERPRETATION:** Every coaching prompt must correspond to an unmistakable sensory signifier (e.g., lit PIN ring) and a non-ambiguous physical/cognitive gesture.

### 6. Active Learning: Context + Learning by Doing + Meaning (`26:51–31:31`, `36:53–37:30`)
- **OBSERVED:** Slide `27:35`: *"The deeper you process information (= focus your attention) the better you learn/retain."* Effective tutorials require **Context** (able to perform the action right then), **Learning by doing** (active execution, not passive text), and **Meaning** (worthwhile *now* for the player's goal/survival). Passive loading-screen walls of text fail (`27:55–28:28`, *Paragon*), and even in-world instructions fail if the player lacks immediate meaning (`28:34–31:15`, *Fortnite* door-editing).
- **INTERPRETATION:** Triggering coaching tips strictly when the combat state makes that action immediately useful matches Hodent's Context + Meaning model.

### 7. Avoid Punishing States During Onboarding (`31:56–32:57`)
- **OBSERVED:** Unless punishment is a core pillar of the game, never punish players (death/hard failure) while they are still learning mechanics (`31:56–32:19`). *Fortnite* Alpha analytics (`32:20–32:57`) showed players who died or hit excessive difficulty during onboarding were much more likely to quit. Learning the game is already demanding enough for the brain.
- **INTERPRETATION:** Match 1 vs Coach must protect the player from frustrating early losses while they are still encoding swipe/tap/flick controls.

### 8. "Why" Before "How/What" & Curse of Knowledge (`33:02–36:46`)
- **OBSERVED:** Due to the curse of knowledge, developers over-explain `what` and `how` details before players understand `why` an action matters (`33:58–34:30`). If using loading screens to occupy wait time, limit to `≤ 3` items and emphasize the *why* (`34:22–35:18`). In playtests, always verify players actually understood the objective (`36:00–36:46`).
- **INTERPRETATION:** Prompts that tell the player *what* to watch without *why* or *how* to respond fail to motivate or teach.

### 9. Memory Lapses & Spaced, Multi-Contextual Repetition (`04:46–05:38`, `37:42–45:27`)
- **OBSERVED:** Slide `38:05` and `37:42–44:28` identify three causes of forgetting:
  - **Encoding deficit:** Superficial encoding from lack of attention/elaboration (fix: draw attention, require active doing).
  - **Storage deficit:** Memory trace weakens over time (fix: repeat mechanics and offload recall to HUD reminders/pinning `40:34–42:17`).
  - **Recall deficit:** Memory exists but is momentarily inaccessible (fix: give timely action reminders, e.g., *"press I to craft"* `43:54–44:28`).
  - Slide `44:45` (*The spacing effect of reminders*): Spacing out reminders flattens the forgetting curve (`44:33–45:02`). Repetition should be **multi-contextual**—practicing a mechanic across varied situations and combined with other mechanics (`45:09–45:27`).
- **INTERPRETATION:** Two identical consecutive repetitions do not prove durable retention; spaced recall must also remind the player *how* to execute the mechanic.

### 10. Classical Conditioning & Audio Signifiers (`45:32–46:29`)
- **OBSERVED:** Repeatedly pairing a distinct sound/music cue with a game event conditions implicit memory at a deep level (`45:38–46:29`, e.g., combat music stopping when no enemies remain). Audio cues offload visual attention.
- **INTERPRETATION:** Consistent audio telegraphing on Coach wind-ups, PIN windows, and low Grip helps players transition off the visual coaching bar.

### 11. Motivation (SDT), Locks-and-Keys & Progression Depth (`46:54–53:30`)
- **OBSERVED:** Motivation directly increases attention (`47:07–48:47`, Piaget vs. Miller candy study). Slide `49:10` distinguishes **Extrinsic** (rewards) from **Intrinsic motivation** (Self-Determination Theory: **Competence, Autonomy, Relatedness**, `49:21–49:54`), plus implicit drives (`49:59–50:17`). Designers should show **locks before keys** (`50:36–52:48`, e.g., *Zelda* grappling poles, *Fortnite* compartmentalized HUD slots) to tease progression, and layer short-, mid-, and long-term goals without overwhelming complexity (`52:48–53:30`).
- **INTERPRETATION:** Staging Lunge/Dodge/PIN/Kick-out in Match 1, Counter in Match 2, and Grip in Match 3 supports Competence before introducing deeper mastery.

### 12. Social Learning & Three Dimensions of Engagement (`53:30–55:18`)
- **OBSERVED:** Cooperative/mentorship social learning is highly effective (`53:30–54:25`), provided the partner is supportive rather than punishing. Effective onboarding engages **Behavioral** (removing barriers/usability), **Cognitive** (active learning), and **Emotional** (game feel/motivation) engagement (`54:46–55:18`).
- **INTERPRETATION:** Coach should act as a playful mentor, and friend-link entry (`/f/<room>`, Bible §9) must not drop un-onboarded newcomers into punishing matches without optional JIT help.

---

## Rules for Thumb War JIT Coaching Bar (§10)

1. **Concrete action + spatial signifier (`02:47–03:46`):** Pair every coaching-bar prompt with clear, present-tense gesture words (`Swipe up`, `Tap`, `Flick up`) rather than abstract icons alone.
2. **One-at-a-time 3-item load cap (`16:10–16:46`):** Show at most 1 coaching-bar tip at a time, and suppress non-urgent tips (e.g., Grip) whenever the player is actively dodging or countering a wind-up.
3. **Combat-safe visual anchoring (`15:05–15:33`, `18:02–18:38`):** Because top-edge banners suffer from inattentional blindness during center-screen combat, pair each top coaching-bar tip with an on-arena/thumb-zone spatial signifier (directional arrow or ring pulse) and trigger it at the start of a readable window.
4. **Immediate Signs & Feedback (`07:35`):** Every prompted action must trigger unmistakable visual/audio/haptic confirmation on the thumb/ring so the player immediately knows the tip succeeded.
5. **Exact affordance parity (`19:32–23:04`):** Ensure every prompted gesture matches the actual hit/input zone with high-contrast legible text and zero false affordances (e.g., if Tip #3 says "**tap** to PIN!", tapping anywhere on the valid target must register).
6. **Live Context + Meaning (`27:35`):** Keep §10's rule that tips appear *only* when the mechanic is immediately actionable and meaningful in the current bout state (never on a static pre-match wall of text).
7. **Zero-punishment Match 1 (`31:56–32:57`):** In Match 1 vs Coach, telegraph Coach lunges generously, allow a forgiving kick-out window on the scripted pin, and guarantee the first bout feels winnable (supporting §3's `≥ 80%` first-win target).
8. **"Why" + "How" in every tip (`33:02–36:46`):** Every tip must state both *why* (tactical intent/consequence) and *how* (exact gesture), especially for resource mechanics like Grip.
9. **Multi-contextual retirement + actionable spaced recall (`43:54–45:27`):** Retire a tip only after 2 successful executions in *distinct* combat moments (e.g., different round states/ranges), and make spaced-recall reminders state the exact input (*how*), not just a warning label.
10. **Audio-cue conditioning (`45:32–46:29`):** Pair each coaching-bar trigger (Coach wind-up, open PIN ring, low Grip) with a distinct, consistent sound cue so players remain conditioned to react after the bar retires.
11. **Staged competence / Locks-before-keys (`49:21–52:48`):** Keep Match 1 focused on core survival/win verbs (Lunge, Dodge, PIN, Kick-out), introducing Counter in Match 2 and Grip in Match 3 only after basic competence is established.
12. **Mentor tone & Friend-link safety (`31:56–32:57`, `53:30–54:25`):** Keep Coach's framing encouraging, and auto-enable the coaching bar for first-time players entering via a `/f/<room>` Challenge-a-Friend link (§9) if they have 0 completed matches.

---

## Violations & Gaps in Bible §10

1. **Top-banner placement risks Inattentional Blindness (`06:46–07:24`, `15:05–15:33`, `18:02–18:38`):** §10 specifies *"a slim, non-blocking top banner"*. Hodent's eye-tracking studies in *Fortnite* and *Paragon* prove players engaged in active combat at center-screen fail to notice top-of-screen or peripheral alerts. Without an accompanying center-arena/thumb-zone signifier or audio cue, players will miss live-bout tips (especially #2 Dodge and #3 PIN).
2. **Tip #6 ("Watch your Grip") violates "Why before What/How" & Recall support (`33:02–36:46`, `43:54–44:28`):** Telling a player `"Watch your Grip"` states *what* to look at, not *why* it matters or *how* to recover/preserve it. This invites an encoding/recall deficit rather than active learning by doing.
3. **Tip #5 ("Meet their lunge with a swipe to counter") lacks input clarity (`02:47–03:46`, `23:04`):** Unlike Tips 1–4 (`Swipe up`, `Swipe sideways`, `tap`, `Flick up`), Tip 5 says only `"a swipe"` without specifying direction or timing, creating ambiguity and unnecessary cognitive load.
4. **Unverified attribution: `"feedback within 100 ms"` (`[VERIFY:D8]`):** Bible §10 states: *"Grounded in Hodent's Gamer's Brain principles [VERIFY:D8]: one new concept at a time, learning by doing, feedback within 100 ms."* While *learning by doing* (`26:51–27:39`) and *Signs & Feedback* (`07:35`) are observed in the talk, **the specific `"100 ms"` latency threshold is NOT stated anywhere in this 57-minute talk**. (Keep `≤ 50 ms` as an engineering target in §3, but remove the `100 ms` attribution to Hodent's talk.)
5. **Retirement after 2 identical successes omits Multi-Contextual Repetition (`44:50–45:27`):** §10 retires each tip *"after it is performed correctly twice"*. Hodent stresses *spaced, multi-contextual repetition* (`45:09–45:27`)—two quick successes in the same situation do not ensure retention under varied opponent patterns.
6. **Hard retirement after 3 matches & `/f/<room>` gap (`04:46–05:38`, `31:56–32:57`, Bible §9):** Retiring the bar permanently *"after 3 matches"* cuts off spaced recall for mechanics that may not have been tested in Matches 1–3. Additionally, Bible §9 drops friends opening `/f/<room>` straight into the chant intro with no menus; §10 does not specify whether a brand-new friend (`0` matches played) receives the coaching bar or is thrown straight into an un-coached, potentially punishing PvP bout.

---

```json
{
  "job": "D8",
  "principles": [
    {
      "name": "Perception is Subjective & Context-Dependent",
      "summary": "Perception is a mental construct shaped by prior knowledge and context; designers cannot assume players interpret icons or cues the same way they do.",
      "timestamp": "02:47",
      "rule_for_thumb_war": "Pair any directional or ring signifier in the coaching bar with concrete, present-tense gesture words rather than relying on abstract icons alone."
    },
    {
      "name": "Working Memory Limits (~3 Items) & Cognitive Load",
      "summary": "Working memory holds roughly 3 items during learning; unfamiliar mechanics carry high load and exceeding capacity causes frustration and drop-off.",
      "timestamp": "16:10",
      "rule_for_thumb_war": "Display at most 1 coaching-bar tip at a time and suppress secondary prompts during peak combat wind-ups."
    },
    {
      "name": "Selective Attention & No Divided Attention",
      "summary": "Attention acts like a spotlight; players engaged in combat suffer inattentional blindness to top/peripheral UI alerts and cannot multitask within the same channel.",
      "timestamp": "15:05",
      "rule_for_thumb_war": "Pair top coaching-bar text with a center-arena or thumb-zone spatial signifier and audio cue so players do not miss prompts while watching the thumbs."
    },
    {
      "name": "UX Framework: Usability & GameFlow",
      "summary": "Good onboarding combines Usability (signs & feedback, clarity, minimum workload, error recovery) with GameFlow (pacing, motivation, emotion).",
      "timestamp": "07:35",
      "rule_for_thumb_war": "Follow every prompted action with immediate visual/audio/haptic confirmation and keep Match 1 pacing forgiving."
    },
    {
      "name": "Four Kinds of Affordances & Zero False Affordances",
      "summary": "Physical, cognitive, sensory, and functional affordances reduce learning load; false affordances mislead and frustrate players.",
      "timestamp": "19:43",
      "rule_for_thumb_war": "Ensure every prompted gesture matches actual thumb-zone physics and legible sensory signifiers with zero false affordances."
    },
    {
      "name": "Active Learning: Context + Learning by Doing + Meaning",
      "summary": "Deep processing requires active execution in live context when the action is immediately meaningful to the player's current goal.",
      "timestamp": "27:35",
      "rule_for_thumb_war": "Trigger each coaching-bar tip only in the exact live bout state where executing it immediately solves a threat or scores."
    },
    {
      "name": "Avoid Punishing States During Onboarding",
      "summary": "Players who die or hit harsh failure while still learning core mechanics are significantly more likely to quit.",
      "timestamp": "31:56",
      "rule_for_thumb_war": "Keep Match 1 vs Coach forgiving (generous lunge telegraphs and kick-out window) so new players learn without frustrating early losses."
    },
    {
      "name": "Why Before How/What (Curse of Knowledge)",
      "summary": "Developers over-explain mechanics before players understand why they matter; onboarding should clarify tactical purpose alongside how to act.",
      "timestamp": "33:58",
      "rule_for_thumb_war": "Make every coaching-bar tip state both the tactical intent (why) and exact input (how), especially for Grip management."
    },
    {
      "name": "Memory Lapses & Spaced, Multi-Contextual Repetition",
      "summary": "Forgetting stems from encoding, storage, or recall deficits; spaced reminders and varied-context practice flatten the forgetting curve.",
      "timestamp": "44:33",
      "rule_for_thumb_war": "Retire tips only after 2 successes across varied combat contexts, and include the exact gesture in spaced-recall reminders."
    },
    {
      "name": "Classical Conditioning via Audio Signifiers",
      "summary": "Repeatedly pairing distinct sound cues with gameplay events conditions implicit memory and offloads visual attention.",
      "timestamp": "45:38",
      "rule_for_thumb_war": "Pair each coaching-bar trigger state (wind-up, open PIN ring, low Grip) with a consistent, distinct sound cue."
    },
    {
      "name": "Intrinsic Motivation (SDT) & Locks-Before-Keys",
      "summary": "Motivation boosts attention; Competence, Autonomy, and Relatedness drive engagement, and teasing upcoming mechanics (locks before keys) builds agency.",
      "timestamp": "49:21",
      "rule_for_thumb_war": "Establish core competence in Match 1 (Lunge, Dodge, PIN, Kick-out) before unlocking Counter in Match 2 and Grip in Match 3."
    },
    {
      "name": "Social Learning & Three Dimensions of Engagement",
      "summary": "Supportive mentorship aids learning, and effective onboarding engages behavioral, cognitive, and emotional dimensions together.",
      "timestamp": "53:30",
      "rule_for_thumb_war": "Keep Coach's tone playful/mentoring and auto-enable the coaching bar for 0-match newcomers entering via Challenge-a-Friend links."
    }
  ],
  "violations_in_section_10": [
    "Slim top-edge banner placement risks inattentional blindness during center-screen thumb combat (observed in Fortnite 15:05-15:33 and Paragon 18:02-18:38 eye-tracking) unless paired with an arena-level spatial/audio signifier.",
    "Tip #6 ('Watch your Grip') gives 'what' without 'why' or actionable 'how' (33:58-36:46, 43:54-44:28), risking an encoding/recall deficit.",
    "Tip #5 ('Meet their lunge with a swipe to counter') omits swipe direction/timing clarity compared to Tips 1-4 (02:47, 23:04).",
    "Unverified attribution: 'feedback within 100 ms' under [VERIFY:D8] is not stated anywhere in Hodent's talk.",
    "Retiring each tip after 'performed correctly twice' does not enforce spaced, multi-contextual repetition (44:33-45:27).",
    "Hard-retiring the coaching bar after 3 matches cuts off spaced recall for rarely triggered mechanics, and §10 does not address onboarding for 0-match players dropped straight into PvP via Challenge-a-Friend (/f/<room>, §9)."
  ]
}
```
