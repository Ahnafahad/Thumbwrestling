# Thumb War — Phase 1 plan and session prompts

> Written 2026-12-18 at the end of the design session. Paste the prompts below into fresh sessions;
> they hold everything a new session needs, so no earlier chat context is required.

## Why the look-dev hands look wrong
The 3D camera explorer and the mood boards were built to choose a **style** and **camera angles**. Their hands are
code-built placeholders posed by guesswork: the clasp reads like a fist bump, the fingers don't hook the way real
hands do, and the thumbs rise from the wrong place at the wrong angles. The "lunge" is a canned animation; there are
no game mechanics in it at all. Nothing in `lookdev/` feeds the simulation or the final hands.
The fix is measurement, not more guessing:
1. **G1** (local, AGY): the real grip and full-hand pose from the videos: all 5 fingers, every joint, both hands.
2. **Own reference capture** (CD, 15 min): front, side and top photos of a real grip, plus slow-mo. This is the ground truth where the videos are unclear.
3. **Grip blockout** (local, Blender): both hands posed bone by bone to those numbers, checked side by side against the stills.
4. **Phase 1** (cloud) corrects the simulation's space model (bible §4.2) from G1 before it hard-codes any geometry.

## What Phase 1 is
Bible §18, **P1 Core sim**: the game's rules as a pure, deterministic program, with no graphics.
- **Cloud builds:**
  - npm workspaces under `games/thumb-war/`: `packages/sim`, `packages/bots`, `tools/balance`
  - fixed-point 60 Hz `step(state, inputs)` (the space model as corrected by G1)
  - thumb state machine, the eight moves with frame data, clash and parry, pin / kick-out / reversal / Grit, the 30 s clock and its phases, Grip / anti-mash / anti-stall
  - the events stream, and a match layer with Bo1 and Bo3
  - tests: unit tests, property tests, golden replays checked for identical results in Node, Chromium and WebKit
  - four bot personalities (Coach, Hustler, Lightning, Professor)
  - a balance tool that runs 20,000 bot bouts and writes a report
- **Exit gate:** bible §16.1 (unit and property tests) and §16.2 (determinism) green, plus a draft balance report.
- **Not in P1:** rendering, touch input, netcode, UI. Those are P2 and later.
- **Local does in parallel:** Tier 1 video analysis with G1 first, the grip blockout, then Tier 2 and the hands.

**Order:** start the **local** session first. Phase 1 reads its results. If the cloud session starts before
`local/research` is pushed, it builds everything that doesn't depend on geometry and marks the rest `[VERIFY]`.

---

## Prompt 1: local session (local Opus orchestrating AGY + Blender)

```
You are the local production session for the game Thumb War, repo ahnafahad/thumbwrestling (start from branch main).
First read: CLAUDE.md, games/thumb-war/docs/00-GAME-BIBLE.md (§4.2, §12, §19, §21),
games/thumb-war/docs/01-LOCAL-WORK-ORDER.md (all of it), games/thumb-war/docs/ART_DIRECTION.md and
games/thumb-war/docs/02-PHASE-1-HANDOFF.md.

Your job is only what the cloud cannot do: analyse the locally downloaded reference videos with AGY, and Blender
work. The cloud's look-dev hands are known to be wrong (grip, finger and thumb placement, joint angles); your
measurements replace them. Precision over speed: every finger, every joint, both hands must match a real thumb fight.

Do this in order, then stop and report:
1. Run job G1 (grip geometry and full-hand pose, all 5 fingers, every joint) through AGY with the standard preamble,
   the job's questions and its JSON schema. Spot-check AGY's angles and timestamps yourself on at least 5 frames
   before accepting them. If any joint is not observable, list it so the CD can photograph it (work-order job 7).
2. Run the other Tier 1 jobs the same way: A1, A2, B1, C1, D1, D2.
3. Write games/thumb-war/docs/research/00-SYNTHESIS.md: every number the simulation and rig need (base distance,
   surface size, reach, joint angles, timings), each with source, sample size and confidence, plus every place the
   bible's current numbers disagree with the evidence (as proposals; do not edit the bible).
4. Commit on branch local/research (message "research: <JOB_ID> <slug>"), push. Never commit the videos.
5. Grip blockout in Blender (work order Part 2 §4a): both right hands in the real grip, every bone of all five
   fingers posed to G1, the 8-pose library, side-by-side renders against G1 stills. Commit on local/assets, push.

Report to me: key findings, the numbers that contradict the bible, the joints you could not measure, and what you
need me to photograph. Then continue with Tier 2 jobs, B4 (MediaPipe landmarks), and the final hands per
ART_DIRECTION.md and the rig contract.

Rules: $0, no paid services or assets; original work only (describe reference games' mechanics, never copy their
art); stills ≤ 200 KB (≤ 300 KB for blockout renders); don't edit the bible or code, only your outputs.
```

## Prompt 2: new cloud session, Phase 1 (run in a fresh chat)

```
Phase P1 (core simulation) for the game Thumb War, repo ahnafahad/thumbwrestling.
Use the studio-router and resume-project skills first. Read CLAUDE.md, then games/thumb-war/docs/
00-GAME-BIBLE.md (Status, §2, §4, §8, §13, §16, §17, §18), DECISIONS.md, PROJECT_STATUS.md and
02-PHASE-1-HANDOFF.md. Decisions D1–D4 and D7 are made; don't re-ask them.

1. Fetch the local branches: git fetch origin 'refs/heads/local/*:refs/remotes/origin/local/*'.
   If local/research exists, merge it and read docs/research/00-SYNTHESIS.md, G1, A1, B1, C1. Correct the bible's
   space model (§4.2: base arrangement and distance, surface, reach), frame data and pin/kick-out numbers from the
   evidence with small edits plus Decision Log rows. Ask me only about changes that alter the rules of play.
   If it doesn't exist yet, build with the bible's [TUNE] numbers, keep every tunable in one config module, and
   list what the research must confirm.
2. Build P1 exactly as 02-PHASE-1-HANDOFF.md "What Phase 1 is" describes: workspaces, fixed-point deterministic
   sim, state machine, moves, clash/parry, pin/kick-out/reversal/Grit, clock, Grip, events, Bo1/Bo3 match layer,
   unit and property tests, golden replays checked in Node and in Chromium/WebKit via Playwright, four bot
   personalities, and the 20k-bout balance tool and report. No rendering, input or netcode in P1.
3. Exit gate: §16.1 and §16.2 green and a balance report draft. Show me the evidence (test output, the report).
Commit often on your session branch, update PROJECT_STATUS.md and the Decision Log, and when the gate is green,
open no PR; tell me and I'll decide about merging to main.
```

## Prompt 3: resume, any later session

```
Resume Thumb War. Use the resume-project skill: read CLAUDE.md, the bible's Status and §17/§18, PROJECT_STATUS.md,
DECISIONS.md, and check for new local/* branches. Tell me where we are and the next step before doing anything.
```
