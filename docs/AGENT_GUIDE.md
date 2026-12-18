# Agent guide

Eleven repository-level subagents live in `.claude/agents/`. **Most work needs none of them**: Claude works
inline and calls a specialist only when an independent pass adds value (review, a long focused task, real
parallel work). Each agent run costs usage from your Claude plan, so the studio caps fan-out at 2.

| Agent | Merges these studio roles | Use for | Writes code? |
|---|---|---|---|
| `lead-game-director` | lead director / coordinator | phase plans, gates, CD checkpoints, cross-discipline conflicts | glue only |
| `game-designer` | systems, level, narrative designer; balance analyst | rules, frame data, economy, levels, story, balance | docs + data |
| `engine-architect` | engine architect | stack, module boundaries, data contracts | scaffolds |
| `gameplay-engineer` | 2D/3D gameplay, game AI, physics engineer | gameplay features + tests | ✅ |
| `network-engineer` | multiplayer engineer | rollback, rooms, signaling, TURN, matchmaking | ✅ |
| `art-director` | art director, character designer, environment artist, UI/UX designer, sound designer | look & sound, asset specs for the local machine | specs |
| `technical-artist` | technical artist, shader engineer, animation & VFX specialist | shaders, lighting, procedural models, IK, VFX | ✅ |
| `qa-playtester` | automated playtester, visual quality reviewer | playtests, screenshots, visual review | ❌ read-only |
| `performance-engineer` | performance engineer | frame time, bundle, memory | ✅ |
| `security-reviewer` | security reviewer | trust boundaries, anti-cheat, validation | ❌ read-only |
| `release-engineer` | deployment engineer | releases on free hosting (with CD approval) | config |

## Rules
- **Independent review is mandatory** for: major architecture changes (`engine-architect` reviewed by `lead-game-director`), multiplayer security (`security-reviewer`), and release readiness (`qa-playtester` + `security-reviewer`).
- **No two agents edit the same files at once.** For genuine parallel implementation, use separate git worktrees (`superpowers:using-git-worktrees`).
- The creator of work never approves it: reviewers are read-only.
- Plugin agents also available: `code-architect`, `code-explorer`, `code-reviewer` (feature-dev), PR review agents (pr-review-toolkit), `code-simplifier`.
