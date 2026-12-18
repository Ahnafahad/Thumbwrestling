---
name: game-security-review
description: "Reviews game security: server authority, input/message validation, replay verification, anti-cheat for P2P, rate limiting, secrets, private-state filtering, and production test-hook stripping. Use before any online launch or when adding backend endpoints."
---

<!-- Generated from scripts/dev/studio-skills.spec.mjs — edit the spec, then run node scripts/dev/gen-studio-skills.mjs -->

# Game Security Review (studio skill)

**When to use:** Before release; when backend code changes.

**Inputs needed:** Server/worker code, protocol schema, build output.

**Related skills:** Built-in `/security-review`, Security Guidance plugin, `multiplayer-design`.

## Workflow
1. Enumerate trust boundaries; list what a malicious client can send.
2. Check validation, auth of rooms, rate limits, replay verification of results, and that clients never decide rewards.
3. Check `dist/` has no test hooks and no secrets; check `.env` files are ignored.
4. Run the built-in `/security-review` on the diff for a second opinion.

## Outputs
Security review report with severity-ranked findings.

## Testing & review
Negative tests for each finding.

## Needs Creative Director approval
Accepting any known risk.

## Failure handling
High-severity findings block release.
