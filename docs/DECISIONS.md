# Studio decisions

| Date | Decision | Why |
|---|---|---|
| 2026-12-18 | Vendor skills into `.claude/skills` at pinned commits (not runtime installs) | persists across cloud sessions; reviewable; reproducible |
| 2026-12-18 | Superpowers and frontend-design via account plugins, not vendored | avoid duplicate skills; fallback flag exists |
| 2026-12-18 | Exclude paid-API generators (Tripo, Gemini image, ElevenLabs) | $0 budget; no API credits assumed |
| 2026-12-18 | wolffe three.js pack: per-game `--specialist` install only | avoid an opinionated pack dictating architecture |
| 2026-12-18 | Merge 24 agent roles into 11 agents | less overlap; lower usage |
| 2026-12-18 | Templates gate test hooks with a compile-time flag, and builds fail on leaks | hooks never reach production |
| 2026-12-18 | Prioritize Thumb War over the remaining 2 of 4 starter templates | CD redirected to the real game |
