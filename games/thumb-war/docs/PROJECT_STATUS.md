# Thumb War — Project status

- **Stage:** 3 → 4. Game bible v1.3 (D1–D4, D7 decided). Art direction in `ART_DIRECTION.md`. Next phase: **P1 Core sim**.
- **Built so far:** no game code (deliberate, bible §18). Look-dev for style and camera only (`lookdev/`): its hands are placeholders with a known-wrong grip and pose.
- **Next (local, start first):** G1 grip and full-hand pose analysis (all 5 fingers, every joint), Tier 1 video jobs, synthesis, grip blockout in Blender. See Prompt 1 in `02-PHASE-1-HANDOFF.md`.
- **Next (cloud, fresh session):** Phase P1. See Prompt 2 in `02-PHASE-1-HANDOFF.md`.
- **CD to do:** 15-minute grip photo and slow-mo capture (work order job 7). Decision D5 (Cloudflare account) before P2 previews; D6 (monetization) before P4.
- **Input + client shell (session branch `claude/thumb-war-input-client`, 2026-12-19):** `packages/input` (pure §5.2 recognizer, §6.1 view mapping for both cameras + left-hand mode, keyboard, frame queue; 43 unit/property tests) and `apps/client` (Vite + three 0.187: 60 Hz fixed step with interpolation, toon kit, arena, Side/Knuckle/Hero/Broadcast rigs in `src/config/framing.ts`, swappable stand-in rig per §12.4, rollback-safe event dispatcher, §9 screens, HUD, PWA). Runs on a **mock sim** behind the §13.3 interface (`src/sim/index.ts` is the one line to swap for `packages/sim`). Evidence: `studio/reports/client/` (report + screenshots), visual and mobile review in `studio/reports/thumb-war/visual-review-2026-12-19.md`. Not verified: real phones, iOS/WebKit, WebGPU.
- **Last updated:** 2026-12-19
