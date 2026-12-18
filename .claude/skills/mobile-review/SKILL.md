---
name: mobile-review
description: "Verifies mobile browser play: touch input, safe areas, orientation, viewport fit, text size, audio unlock, iOS Safari quirks (no Vibration API, 100dvh), performance budgets, and tells the CD exactly what to check on a real phone. Use for any mobile-targeted game."
---

<!-- Generated from scripts/dev/studio-skills.spec.mjs — edit the spec, then run node scripts/dev/gen-studio-skills.mjs -->

# Mobile Review (studio skill)

**When to use:** Mobile is a target platform (default for this studio).

**Inputs needed:** Game with mobile Playwright project (Pixel 7 profile in templates).

**Related skills:** `playtest-game`, `game-ui-ux`, `input-systems`.

## Workflow
1. Run the `@mobile` playtests (touch tap/drag, viewport fit).
2. Check: no edge-gesture conflicts (24 px margins), `touch-action:none`, text ≥ 14 px, buttons ≥ 44 px, safe-area insets, landscape behaviour.
3. Cloud cannot touch a real phone: produce a 5-item real-device checklist for the CD with a preview URL when one exists.

## Outputs
Mobile section in the playtest report + device checklist.

## Testing & review
`@mobile` Playwright tests.

## Needs Creative Director approval
Publishing a preview URL (public deployment).

## Failure handling
If WebKit is not installed, note iOS coverage as unverified.
