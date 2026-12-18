---
name: studio-router
description: "Studio entrypoint for ANY game-development request in this repo: new game, feature, art, feel, netcode, bug, test, release or \"where were we\". Classifies the request, loads the right studio and vendored skills, picks agents, and enforces the lifecycle and approval checkpoints. Use proactively at the start of every game task, before writing code."
---

<!-- Generated from scripts/dev/studio-skills.spec.mjs — edit the spec, then run node scripts/dev/gen-studio-skills.mjs -->

# Studio Router (studio skill)

**When to use:** At the start of any game-related request in this repository, and whenever the work changes phase (design → build → test → release).

**Inputs needed:** The request; `games/<name>/docs/` (bible, DECISIONS.md, PROJECT_STATUS.md) if a game is named; docs/ENGINE_SELECTION.md.

**Related skills:** `gamedev-router` (vendored engine/task router), `threejs-game-director` and `threejs-skill-router` (3D), `superpowers:brainstorming`, `superpowers:writing-plans`.

## Workflow
1. Identify the target game folder (`games/<name>/`) or "new game". If a game has a bible (`docs/00-GAME-BIBLE.md`), it outranks everything else: read its Status, Open Decisions and Build Order first.
2. Classify the request with the table in **Routing** below and load only the listed skills (do not load everything).
3. Place the work in the lifecycle (docs/LIFECYCLE.md). Never implement past a stage whose gate is not met; say which gate is missing.
4. If the next step depends on an OPEN creative decision, stop and ask the Creative Director with options + recommendation (see `new-game` checkpoint rules). Do not ask about internal code details.
5. Pick agents from `.claude/agents/` only when they add value; default is to do the work inline. Never fan out more than 2 agents at once (usage limits).
6. Finish every task with evidence (tests, playtest report, screenshots) and update `PROJECT_STATUS.md` and `DECISIONS.md` of the game.

## Routing

| Request looks like | Load | Agent (optional) |
|---|---|---|
| New game idea, "let's make…" | `new-game` → `engine-selection` → `game-design-document` | lead-game-director |
| Rules, loop, mechanics, numbers | `core-loop-design`, `game-mechanics`, `game-balance`, `balance-simulation` | game-designer |
| Levels / encounters | `level-design` (vendored) | game-designer |
| Story / dialogue | `narrative-design`, `dialogue-systems` | game-designer |
| Currencies, rewards, shop | `economy-design` | game-designer |
| Look, style, characters | `art-direction`, `character-design`, `environment-design`, `lighting-design` | art-director |
| 3D models from code | `procedural-modeling`, `threejs-procedural-geometry` | technical-artist |
| Shaders / materials | `shader-programming`, `threejs-shaders`, `threejs-materials` | technical-artist |
| Animation / VFX / juice | `game-animation`, `vfx-design`, `game-feel` | technical-artist |
| HUD / menus | `game-ui-ux`, `threejs-game-ui-designer`, `frontend-design:frontend-design` | art-director |
| Audio | `audio-design` | art-director |
| Architecture / engine | `engine-selection`, `game-architecture` | engine-architect |
| Real-time online (fighting, action) | `rollback-netcode`, `multiplayer-design` | network-engineer |
| Turn-based online | `multiplayer-design` | network-engineer |
| Input / touch / gestures | `input-systems` (vendored) | gameplay-engineer |
| Physics | `physics-tuning`, `threejs-physics` | gameplay-engineer |
| Saving | `save-systems` (vendored) | gameplay-engineer |
| Bug | `superpowers:systematic-debugging` (+ `threejs-debug-profiler` for 3D) | — |
| Slow / janky | `performance-optimization`, `threejs-performance` | performance-engineer |
| "Does it work?" / playtest | `playtest-game`, `web-game-playtest`, `visual-review`, `mobile-review` | qa-playtester |
| Multiplayer testing | `multiplayer-test` | qa-playtester |
| Security / cheating | `game-security-review` | security-reviewer |
| Ship it | `release-game`, `free-hosting`, `threejs-qa-release` | release-engineer |
| "Where were we?" | `resume-project` | — |

Name collisions: the studio deliberately does **not** define its own `level-design`, `audio-design`, `game-juice` (use `game-feel`), `game-ui-design` (use `game-ui-ux`), `input-system`, `save-system`, `physics-system`, `shader-development`, `performance-optimization`, `systematic-debugging`: vendored or plugin skills already cover them.

## Outputs
A short routing note to the user (which skills/agents, which lifecycle stage, any blocking decision) followed by the work itself.

## Testing & review
Routing is correct if the loaded skills match the table and no stage gate is skipped.

## Needs Creative Director approval
Any OPEN decision in the bible; new paid service; public deployment; enabling billing; adding a heavy dependency (> 200 KB gz).

## Failure handling
If a referenced skill is missing, run `node scripts/install-skills.mjs --check` and say what is missing; continue with the closest available skill.
