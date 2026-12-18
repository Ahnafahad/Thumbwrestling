---
name: resume-project
description: "Restores context in a fresh session: reads CLAUDE.md, the game's bible, PROJECT_STATUS.md, DECISIONS.md and git log, verifies the environment, and proposes the next task. Use at the start of a session or when asked \"where were we\"."
---

<!-- Generated from scripts/dev/studio-skills.spec.mjs — edit the spec, then run node scripts/dev/gen-studio-skills.mjs -->

# Resume Project (studio skill)

**When to use:** Session start; after a long break; "what's next?".

**Inputs needed:** Repository state.

**Related skills:** `studio-router`.

## Workflow
1. Run `bash scripts/verify-environment.sh --quick`.
2. Read `games/*/docs/PROJECT_STATUS.md` and the bible's Status, Open Decisions and Build Order; `git log --oneline -15`.
3. Check for new `local/*` branches (research/assets from the local machine) and summarize what arrived.
4. Report: where we are, what is blocked on the CD, the recommended next task.

## Outputs
A 10-line status brief and a proposed next step.

## Testing & review
Environment check passes or failures are listed.

## Needs Creative Director approval
None.

## Failure handling
If status files are stale, reconstruct from git log and say so.
