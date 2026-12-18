---
name: free-hosting
description: "Selects and verifies zero-cost hosting (Cloudflare Workers Static Assets/Pages, Durable Objects, TURN, GitHub Pages, itch.io) against current free-tier limits, with deploy and rollback steps. Use when a game needs a URL or a backend."
---

<!-- Generated from scripts/dev/studio-skills.spec.mjs — edit the spec, then run node scripts/dev/gen-studio-skills.mjs -->

# Free Hosting (studio skill)

**When to use:** Deployment or backend planning.

**Inputs needed:** Static vs backend needs, message rates, storage.

**Related skills:** docs/FREE_HOSTING_GUIDE.md, Cloudflare plugin skills, `itch-publish`.

## Workflow
1. Re-verify the current free limits online before deciding (they change).
2. Compute the game's expected usage against limits (requests/day, WebSocket messages, storage, egress).
3. Recommend; list account steps the CD must do (accounts are never created by Claude).

## Outputs
Hosting decision row + deploy instructions.

## Testing & review
Usage estimate table with margins.

## Needs Creative Director approval
Account creation, public deployment, anything that could bill.

## Failure handling
If limits would be exceeded, redesign (e.g. P2P instead of relay) rather than upgrading.
