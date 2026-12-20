# Thumb War — Project status

- **Stage:** 4 (build). Game bible v1.4. **Phase P1 Core sim: exit gate met (2026-12-18)**, on branch `claude/modest-volta-bwfbhy`, not merged to `main` (CD decides).
- **Built in P1** (`packages/sim`, `packages/bots`, `tools/balance`; see `README.md`):
  - Pure, integer-only 60 Hz `step(state, in1, in2)`: state machine, 8 moves with frame data, cancels / upgrade / buffer / fumble, clash and parry, pin / kick-out / reversal / Grit, 30 s clock phases, Grip regen, stall rule, 22 event types, replays, Bo1 / Bo3 match layer. Every tunable is in `packages/sim/src/config.ts`.
  - Four bots (Coach, Hustler, Lightning, Professor) on the same 1-byte inputs with reaction-delayed perception.
  - Balance CLI: 20,000 bouts in ~4 s; report in `docs/balance/BALANCE-REPORT.md`.
- **Gate evidence:** §16.1: 83 Vitest tests (47 sim rules + 4 property tests, 10 bot / match, 22 golden); §16.2: 21 golden replays identical in Node, Chromium and WebKit (Playwright); balance draft: median 22.7 s, finish variety OK, Trap Artist fails the style gate (42–45%).
- **Input + client shell (session branch `claude/thumb-war-input-client`, 2026-12-19):** `packages/input` (pure §5.2 recognizer, §6.1 view mapping for both cameras + left-hand mode, keyboard, frame queue; 43 unit/property tests) and `apps/client` (Vite + three 0.187: 60 Hz fixed step with interpolation, toon kit, arena, Side/Knuckle/Hero/Broadcast rigs in `src/config/framing.ts`, swappable stand-in rig per §12.4, rollback-safe event dispatcher, §9 screens, HUD, PWA). Runs on a **mock sim** behind the §13.3 interface (`src/sim/index.ts` is the one line to swap for `packages/sim`). Evidence: `studio/reports/client/` (report + screenshots), visual and mobile review in `studio/reports/thumb-war/visual-review-2026-12-19.md`. Not verified: real phones, iOS/WebKit, WebGPU.
- **Blocked on the CD:** D8 (Parry timing) and D9 (late-bout Grip), see `DECISIONS.md`. D5 (Cloudflare account) before P2 previews; D6 before P4.
- **Waiting on local research** (no `local/*` branch yet): G1 base arrangement / distance / surface, B1 reach, A1 frame data, C1 pin and kick-out timing. Numbers marked `[VERIFY]` in `config.ts` (`RESEARCH_TODO`).
- **Next (cloud):** P2 Feel: input recognizer, renderer with stand-in hands, vs-AI mode, preview deploy; tuning pass 2 (bimodal bout length, Trap Artist, slip-refill exploit, Flank's role, Professor bot v2).
- **CD to do:** 15-minute grip photo and slow-mo capture (work order job 7); decide D8, D9.
- **Last updated:** 2026-12-18
