# Game development lifecycle

Every game moves through these stages. Small games compress them (a jam game may do 1–6 in an afternoon),
but **no stage is skipped**, and nothing is built at scale before the core loop is understood.
`studio-router` places every task in a stage and checks its gate.

| # | Stage | Output | Gate to leave the stage | CD decision? |
|---|---|---|---|---|
| 1 | Creative discovery | answers to discovery questions | CD confirms concept | ✅ |
| 2 | Concept & intended experience | pitch, pillars, anti-pillars | CD approves pillars | ✅ |
| 3 | Game bible (PRD+GDD+TDD) | `docs/00-GAME-BIBLE.md` | no OPEN decision blocks the next stage | ✅ open decisions |
| 4 | Technical profile | ENGINE_SELECTION scoring + template | template `npm run verify` passes | ✅ stack |
| 5 | Core gameplay (real architecture, no throwaway code) | rules module + tests + minimal presentation | rules tests + playtest green | — |
| 6 | Gameplay validation | bot balance sims + CD plays it | targets met; CD says the core is fun | ✅ feel sign-off |
| 7 | Art direction | ART_DIRECTION.md + mock frames | CD picks a direction | ✅ |
| 8 | Visual target slice | one screen at final quality | visual review ≥ target | ✅ |
| 9 | Full production | all features/content | feature-complete checklist | — |
| 10 | Animation, sound, game feel | effect tiers, audio pack | feel review | ✅ |
| 11 | Automated + human playtesting | playtest reports, CD sessions | no P0/P1 bugs | — |
| 12 | Balancing & refinement | balance reports | balance gate green | — |
| 13 | Performance | budget report | budgets met on target devices | — |
| 14 | Security & reliability | security review | no high findings | — |
| 15 | Deployment & release | live URL + smoke report | CD approves publication | ✅ |

At the end of each stage: summarize what was done, show the evidence, update `PROJECT_STATUS.md`, and open the next decision checkpoint.
