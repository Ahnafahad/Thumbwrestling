# EXAMPLE: grip geometry and kick-out rhythm read from the research synthesis

> **EXAMPLE, NOT DESIGN.** This report shows what the tool produces. Its numbers are not a recommendation.

Status EXAMPLE, NOT DESIGN · proposal `example-g1-geometry` against the shipped numbers · 20,000 bot bouts each · seed 1

Numbers used (hash): baseline `4a7dabc8`, proposal `f1059504`

EXAMPLE, NOT DESIGN. This file only shows how a proposal works. Its numbers were copied from docs/research/00-SYNTHESIS.md on local/research, not chosen by a designer. The research's asymmetric reach (+750 forward, -400 back, 500 sideways from neutral) cannot be written as numbers: the sim has one round reach, so changing that needs a rule change.

## Result

| Check | Target | Baseline | Proposal |
|---|---|---|---|
| Median bout length | 15–25 s | **PASS** · 22.7 s (22.1 s to 23.5 s) | **FAIL** · 30.0 s (30.0 s to 30.0 s) |
| Every style pair | 45–55% | **FAIL** · 57.7% (55.7% to 59.6%) · worst: heavyKnuckle vs trapArtist | **FAIL** · 59.0% (57.0% to 60.9%) · worst: heavyKnuckle vs trapArtist |
| No finish family above 35% | ≤ 35% | **PASS** · 25.3% (24.7% to 25.9%) · top: bell: Grip lead | **FAIL** · 40.0% (39.4% to 40.7%) · top: bell: Grip lead |
| Geometry | works from both sides | **OK WITH WARNINGS** | **OK WITH WARNINGS** |

The first three are the bible §16.4 gates. PASS and FAIL use the measured value; "too close to call" means the interval crosses the limit, so run more bouts.

## Numbers changed

| Number | Shipped | Proposal | Why |
|---|---|---|---|
| `world.baseY` | 600 | **480** | Same G1 example: total base gap about 1,025 units, inside the 950-1,100 board range (confidence: medium) |
| `world.baseX` | 0 | **180** | G1 example pivots P1 (-180,-480), P2 (+180,+480): bases sit diagonally, 15-30 degrees off the reach axis (confidence: medium) |
| `world.halfWidth` | 1000 | **750** | G1 board surface is about 1,500 x 1,500 units (confidence: medium) |
| `pin.arcPeriod` | 36 | **54** | C1 suggests trying a 54-72 frame arc instead of 36; this uses the fast end (confidence: low) |

**Read this first**

- world.baseX: read bot results with care, once the bases are more than about half a contact distance apart sideways, the bots switch to a plan built for that (line up, then Lunge or Flank), so part of the difference is the new plan

## What changed in the fights

Each value is followed by its 95% confidence interval. **Yes** means the difference is larger than chance usually produces. With this many rows, one or two can still say Yes by luck, so trust large and consistent changes most.

**Bout**

| | Baseline | Proposal | Difference | Clear? |
|---|---|---|---|---|
| Median bout length | 22.7 s (22.1 s to 23.5 s) | 30.0 s (30.0 s to 30.0 s) | +7.3 s (+6.5 s to +7.9 s) | **Yes** |
| Mean bout length | 20.4 s (20.2 s to 20.5 s) | 22.9 s (22.8 s to 23.1 s) | +2.5 s (+2.3 s to +2.7 s) | **Yes** |
| Won by a pin | 52.3% (51.6% to 52.9%) | 40.7% (40.0% to 41.4%) | −11.5 pts (−12.5 pts to −10.6 pts) | **Yes** |
| Decided at the bell on Grip | 25.3% (24.7% to 25.9%) | 40.0% (39.4% to 40.7%) | +14.7 pts (+13.8 pts to +15.7 pts) | **Yes** |
| Decided at the bell on center time | 22.3% (21.8% to 22.9%) | 19.2% (18.7% to 19.8%) | −3.1 pts (−3.9 pts to −2.3 pts) | **Yes** |
| Draw | 0.1% (0.1% to 0.2%) | 0.0% (0.0% to 0.1%) | −0.1 pts (−0.2 pts to −0.0 pts) | **Yes** |

**Pins**

| | Baseline | Proposal | Difference | Clear? |
|---|---|---|---|---|
| Pins landed (including reversals) | 3.17 (3.14 to 3.20) | 6.22 (6.18 to 6.27) | +3.05 (+3.00 to +3.10) | **Yes** |
| Pin attempts that land | 92.1% (91.8% to 92.5%) | 95.0% (94.9% to 95.2%) | +2.9 pts (+2.5 pts to +3.3 pts) | **Yes** |
| Pins escaped by kick-out | 74.1% (73.8% to 74.5%) | 70.5% (70.2% to 70.9%) | −3.6 pts (−4.0 pts to −3.1 pts) | **Yes** |
| Pins that are reversals | 11.3% (11.0% to 11.6%) | 24.4% (24.1% to 24.7%) | +13.1 pts (+12.6 pts to +13.5 pts) | **Yes** |
| Pins that win the bout | 16.5% (16.2% to 16.8%) | 6.5% (6.4% to 6.7%) | −9.9 pts (−10.2 pts to −9.6 pts) | **Yes** |
| Grit used | 0.74 (0.73 to 0.75) | 0.57 (0.56 to 0.58) | −0.17 (−0.19 to −0.16) | **Yes** |

**Move use**

| | Baseline | Proposal | Difference | Clear? |
|---|---|---|---|---|
| Jab started | 15.94 (15.80 to 16.08) | 7.58 (7.46 to 7.70) | −8.37 (−8.55 to −8.18) | **Yes** |
| Lunge started | 5.37 (5.33 to 5.42) | 6.83 (6.77 to 6.88) | +1.45 (+1.38 to +1.52) | **Yes** |
| Tuck started | 1.72 (1.67 to 1.78) | 1.10 (1.06 to 1.14) | −0.63 (−0.69 to −0.56) | **Yes** |
| Retreat started | 0.21 (0.21 to 0.22) | 0.18 (0.17 to 0.18) | −0.04 (−0.05 to −0.03) | **Yes** |
| Step started | 1.92 (1.87 to 1.97) | 1.29 (1.26 to 1.31) | −0.63 (−0.69 to −0.58) | **Yes** |
| Flank started | 0.35 (0.34 to 0.37) | 1.83 (1.81 to 1.85) | +1.48 (+1.46 to +1.50) | **Yes** |
| Counter started | 3.75 (3.72 to 3.78) | 3.15 (3.13 to 3.17) | −0.60 (−0.64 to −0.57) | **Yes** |
| Pin started | 3.05 (3.03 to 3.08) | 4.95 (4.92 to 4.98) | +1.90 (+1.86 to +1.94) | **Yes** |
| Jabs that miss | 52.0% (51.8% to 52.2%) | 70.5% (70.0% to 70.9%) | +18.5 pts (+18.0 pts to +19.0 pts) | **Yes** |
| Lunges that miss | 9.4% (9.2% to 9.6%) | 8.8% (8.6% to 9.0%) | −0.6 pts (−0.9 pts to −0.4 pts) | **Yes** |
| Flanks that miss | 82.0% (81.1% to 82.8%) | 21.9% (21.4% to 22.3%) | −60.1 pts (−61.1 pts to −59.1 pts) | **Yes** |
| Counters that miss | 53.7% (53.3% to 54.1%) | 49.2% (48.8% to 49.6%) | −4.5 pts (−5.0 pts to −4.0 pts) | **Yes** |

**Exchanges**

| | Baseline | Proposal | Difference | Clear? |
|---|---|---|---|---|
| Jab hits (Nudge) | 5.70 (5.64 to 5.77) | 1.85 (1.81 to 1.89) | −3.85 (−3.93 to −3.78) | **Yes** |
| Lunge or Flank hits (Press) | 1.93 (1.91 to 1.95) | 3.77 (3.74 to 3.80) | +1.84 (+1.80 to +1.87) | **Yes** |
| Even Clash (counted once per thumb) | 4.86 (4.80 to 4.92) | 3.21 (3.17 to 3.25) | −1.65 (−1.72 to −1.58) | **Yes** |
| Parry | 0.81 (0.80 to 0.82) | 1.11 (1.09 to 1.13) | +0.30 (+0.28 to +0.32) | **Yes** |
| Slip (0 Grip) | 0.98 (0.96 to 1.00) | 1.10 (1.07 to 1.13) | +0.12 (+0.09 to +0.16) | **Yes** |
| Fumble | 1.80 (1.78 to 1.83) | 3.27 (3.24 to 3.30) | +1.47 (+1.43 to +1.51) | **Yes** |
| Cancel (feint) | 0.04 (0.04 to 0.04) | 0.17 (0.16 to 0.18) | +0.13 (+0.13 to +0.14) | **Yes** |

**Win share**

| | Baseline | Proposal | Difference | Clear? |
|---|---|---|---|---|
| P1 seat | 49.9% (49.2% to 50.6%) | 50.3% (49.6% to 51.0%) | +0.4 pts (−0.6 pts to +1.4 pts) | no |
| Style classic vs the other styles | 51.1% (50.0% to 52.3%) | 51.2% (50.1% to 52.3%) | +0.1 pts (−1.5 pts to +1.7 pts) | no |
| Style quickSlip vs the other styles | 51.2% (50.1% to 52.3%) | 50.9% (49.8% to 52.0%) | −0.3 pts (−1.9 pts to +1.3 pts) | no |
| Style heavyKnuckle vs the other styles | 53.5% (52.4% to 54.7%) | 54.7% (53.5% to 55.8%) | +1.1 pts (−0.5 pts to +2.7 pts) | no |
| Style trapArtist vs the other styles | 44.1% (43.0% to 45.2%) | 43.3% (42.1% to 44.4%) | −0.9 pts (−2.4 pts to +0.7 pts) | no |
| Bot coach vs the other bots | 25.7% (24.7% to 26.7%) | 20.4% (19.5% to 21.4%) | −5.2 pts (−6.6 pts to −3.9 pts) | **Yes** |
| Bot hustler vs the other bots | 51.7% (50.6% to 52.8%) | 54.2% (53.0% to 55.3%) | +2.4 pts (+0.8 pts to +4.0 pts) | **Yes** |
| Bot lightning vs the other bots | 72.4% (71.4% to 73.5%) | 69.6% (68.5% to 70.6%) | −2.9 pts (−4.3 pts to −1.4 pts) | **Yes** |
| Bot professor vs the other bots | 50.2% (49.1% to 51.3%) | 55.9% (54.8% to 57.0%) | +5.7 pts (+4.1 pts to +7.3 pts) | **Yes** |

**Winning finishes by move family** (share of decided bouts)

| Family | Baseline | Proposal |
|---|---|---|
| bell: Grip lead | 25.3% | 40.0% |
| bell: center line | 22.4% | 19.2% |
| lunge | 21.8% | 14.3% |
| grip | 12.6% | 9.5% |
| flank | 0.6% | 6.9% |
| counter | 11.7% | 6.1% |
| reversal | 4.9% | 3.8% |
| pin | 0.7% | 0.1% |

**Styles** (row's win share against column, baseline → proposal)

| | classic | quickSlip | heavyKnuckle | trapArtist |
|---|---|---|---|---|
| **classic** | — | 49.1% → 49.8% | 48.9% → 47.3% | 55.4% → 56.5% |
| **quickSlip** | 50.9% → 50.2% | — | 48.2% → 47.7% | 54.6% → 54.7% |
| **heavyKnuckle** | 51.1% → 52.7% | 51.8% → 52.3% | — | 57.7% → 59.0% |
| **trapArtist** | 44.6% → 43.5% | 45.4% → 45.3% | 42.3% → 41.0% | — |

**Bots** (row's win share against column, baseline → proposal)

| | coach | hustler | lightning | professor |
|---|---|---|---|---|
| **coach** | — | 30.1% → 22.5% | 18.5% → 14.4% | 28.4% → 24.4% |
| **hustler** | 69.9% → 77.5% | — | 28.2% → 33.2% | 56.9% → 51.7% |
| **lightning** | 81.5% → 85.6% | 71.8% → 66.8% | — | 64.1% → 56.3% |
| **professor** | 71.6% → 75.6% | 43.1% → 48.3% | 35.9% → 43.7% | — |

**Bout length** (share of bouts, 3-second buckets)

| | Baseline | Proposal |
|---|---|---|
| 0–3 s | 7.6% | 6.0% |
| 3–6 s | 11.5% | 5.8% |
| 6–9 s | 2.6% | 3.4% |
| 9–12 s | 5.1% | 3.1% |
| 12–15 s | 4.2% | 4.1% |
| 15–18 s | 7.5% | 6.1% |
| 18–21 s | 9.2% | 7.1% |
| 21–24 s | 3.3% | 3.3% |
| 24–27 s | 1.1% | 1.7% |
| 27–30 s | 0.1% | 0.1% |
| reached the bell | 47.7% | 59.3% |

## Geometry of the proposal

**Verdict: OK WITH WARNINGS** (classic vs classic)

- Warning: Jab cannot hit from the start position (best level is 203 units short); it needs 1 set-up move.
- Warning: Lunge cannot hit from the start position (best level is 201 units short); it needs 1 set-up move.
- Warning: Flank left cannot hit from the start position (best level is 310 units short); it needs 1 set-up move.
- Warning: Flank right cannot hit from the start position (best level is 21 units short); it needs 1 set-up move.
- Warning: A pin after my Lunge lands (Press) needs near-perfect timing: 2 frames to spare at best.
- Warning: A pin after my Flank lands (Press) needs near-perfect timing: 0 frames to spare at best.

**Space** (units)

| | Value | Room to spare |
|---|---|---|
| Gap between bases | 1026 | touching is possible up to 1859 |
| Gap between tips at the start | 445 | |
| Closest the tips can get | 0 | contact: 160 (needs < 160) · pin ring: 210 (needs ≤ 210) |
| Farthest past the center line | 370 | needs > 0 |

Both sides get exactly the same results, so the tables below hold for P1 and P2 (left and right are each player's own).

**Contact against an idle opponent**

| Attack | From the start position, by swipe length 0–7 | Set-up moves needed | Best spare | Lines that hit (with that many set-ups) | Example |
|---|---|---|---|---|---|
| Jab | -227 -222 -218 -214 -210 -207 -205 -203 | 1 | 144 | 10 of 63 (16%) | Flank right (level 3) → Jab (level 7) |
| Lunge | -201 -201 -201 -201 -201 -201 -202 -201 | 1 | 151 | 12 of 63 (19%) | Flank right (level 3) → Lunge (level 3) |
| Flank left | -310 -312 -314 -316 -319 -321 -323 -326 | 1 | 8 | 2 of 63 (3%) | Flank right (level 7) → Flank left (level 0) |
| Flank right | -30 -25 -21 -21 -22 -27 -31 -33 | 1 | 141 | 10 of 63 (16%) | Jab (level 3) → Flank right (level 3) |

Bold = hits, with that many units to spare. Negative = misses by that much.

**Pins**

| Opening | Tested lines that end in a pin | Best spare time | Best spare distance | Easiest line |
|---|---|---|---|---|
| after my Lunge lands (Press) | 12 of 12 (100%) | 2 f (33 ms) | 109 | Step right (level 7) → Lunge (level 0) → Pin |
| after my Flank lands (Press) | 12 of 12 (100%) | 0 f (0 ms) | 91 | Flank right (level 7) → Flank left (level 0) → Pin |
| after my Parry | 24 of 24 (100%) | 12 f (200 ms) | 86 | they Flank right (level 0) at frame 1, I swipe up (Counter) (level 4) at frame 6 → Pin |
| after their Lunge misses | 112 of 840 (13%) | 14 f (233 ms) | 32 | they Lunge (level 0) at frame 1, I Step right (level 3) at frame 1 → Pin |
| after their Flank misses | 135 of 561 (24%) | 8 f (133 ms) | 114 | they Flank right (level 0) at frame 1 → Pin |
| after their Counter misses | 36 of 72 (50%) | 6 f (100 ms) | 35 | they swipe up (Counter) (level 4) at frame 7, I Jab (level 0) at frame 1 → Step right (level 3) → Pin |
| after their Pin misses | 114 of 114 (100%) | 17 f (283 ms) | 210 | Step right (level 3), they Pin at frame 35, I Lunge (level 0) at frame 1 → Pin |
| when they Slip (0 Grip) | 5 of 16 (31%) | 17 f (283 ms) | 37 | Step right (level 7), they run out of Grip → Jab (level 7) → Pin |

**Reversal by Parry:** 25 of 800 (3%) tested lines; for example I Step right (level 0), they Lunge (level 0) with 14 Grip, I swipe up at frame 7.

**Kick-out and reversal window** (frames of the count on which a flick works; Grit off)

| Phase | Grip | Count | Frames that escape | of which reverse | First chance |
|---|---|---|---|---|---|
| normal | 100 | 90 f | 34 f (567 ms) | 10 f | frame 19 |
| normal | 75 | 90 f | 26 f (433 ms) | 6 f | frame 21 |
| normal | 51 | 90 f | 22 f (367 ms) | 6 f | frame 22 |
| normal | 50 | 90 f | 22 f (367 ms) | 0 f | frame 22 |
| normal | 25 | 90 f | 14 f (233 ms) | 0 f | frame 24 |
| normal | 5 | 90 f | 10 f (167 ms) | 0 f | frame 25 |
| Sudden Grip | 100 | 45 f | 17 f (283 ms) | 5 f | frame 19 |
| Sudden Grip | 75 | 45 f | 13 f (217 ms) | 3 f | frame 21 |
| Sudden Grip | 51 | 45 f | 11 f (183 ms) | 3 f | frame 22 |
| Sudden Grip | 50 | 45 f | 11 f (183 ms) | 0 f | frame 22 |
| Sudden Grip | 25 | 45 f | 7 f (117 ms) | 0 f | frame 24 |
| Sudden Grip | 5 | 45 f | 5 f (83 ms) | 0 f | frame 25 |

The search tries set-up moves, dodges and timings in steps, then taps on the first frame the ring lights. "Not found" means no tested line worked.

---

Bots are a model of players, not players. Use this report to choose what to try on a phone, not to decide how it feels.
