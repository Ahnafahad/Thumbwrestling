---
name: release-game
description: "Release checklist and process: verify (typecheck, tests, build, playtests, visual and mobile review, security), size/perf budgets, licences/credits, changelog, then deploy to a free host only with CD approval. Use when preparing a build for others to play."
---

<!-- Generated from scripts/dev/studio-skills.spec.mjs — edit the spec, then run node scripts/dev/gen-studio-skills.mjs -->

# Release Game (studio skill)

**When to use:** A milestone is ready for players.

**Inputs needed:** Game folder, hosting choice.

**Related skills:** `free-hosting`, `threejs-qa-release`, `threejs-deployment`, `itch-publish`.

## Workflow
1. Run `npm run verify` and the full playtest; attach evidence.
2. Check budgets (download size, fps), credits/licences file, no test hooks in prod.
3. Ask the CD for approval to publish, naming the target URL and provider.
4. Deploy; smoke-test the live URL with Playwright; record version + URL in PROJECT_STATUS.md; document rollback.

## Outputs
Release notes, live URL, post-deploy smoke report.

## Testing & review
Post-deploy smoke playtest against the live URL.

## Needs Creative Director approval
**Always** before a public deployment.

## Failure handling
If live smoke fails, roll back immediately and report.
