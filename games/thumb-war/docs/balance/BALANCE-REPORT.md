# Thumb War — Balance report (DRAFT 1, Phase P1)

> **Date:** 2026-12-18 · **Sim version:** 1 · **Status:** draft for the P1 exit gate (bible §18: "balance gate draft").
> **Method:** bot-vs-bot bouts through the real sim and the real 1-byte inputs (bible §8, §16.4). Every bot pairing
> (4 × 4) × every style pairing (4 × 4), both seats, round-robin to 20,000 bouts per run. One run takes ~4 s on
> 4 cores. **Reproduce:** `cd games/thumb-war && node tools/balance/src/cli.ts --bouts 20000 --seed 1`
> (`--set path=value` overrides any number in `packages/sim/src/config.ts` for an experiment).
> **Caveat:** bots are a model of players, not players. Every number below is "what these four bots do"; the
> real check is the CD's phone in P2. Research (G1, A1, B1, C1) has not arrived yet: geometry and frame data are
> still the bible's `[TUNE]` starting numbers.

## Verdict

| Run | What changed | Median length (15–25 s) | Style pairs (45–55%) | Top finish family (≤ 35%) | Fall / bell | Parries per bout |
|---|---|---|---|---|---|---|
| **A** baseline | bible Grip costs | 30.0 s **FAIL** | 45.7–54.3% PASS | bell on Grip 45.6% **FAIL** | 34% / 66% | 0.58 |
| **B** tuning pass 1 (committed) | Pin cost 15 → 5, other costs ≈ ×0.7 | **22.7 s PASS** | trapArtist 42.3% **FAIL** | bell on Grip 25.3% PASS | 52% / 48% | 0.81 |
| **C** B + regen after 0:15 | `lateRegenPerFrame` 5 Grip/s (**rule change**) | 21.8 s PASS | trapArtist 43.1% FAIL | bell on Grip 35.7% **FAIL** | 61% / 39% | 0.83 |
| **D** B + literal clash text | parry decided by *active* start | 30.0 s **FAIL** | trapArtist 44.4% FAIL | bell on Grip 29.3% PASS | 44.5% / 55.5% | **0.20** |

Seat bias is 49.7–50.0% in every run (P1 and P2 are mirror-exact; a property test enforces it).

**Draft gate result (run B): 2 of 3 §16.4 checks pass.** Bout length and finish variety pass; the style check fails
on Trap Artist alone: the three pairs without it are all within 48.2–51.8%, while Trap Artist scores 44.6% vs
Classic, 45.4% vs Quick-Slip and 42.3% vs Heavy Knuckle.

## What the runs found

1. **The bible's space model could not produce contact (fixed).** Bases at y = ±1000 with reach 850 leave the tips
   300 apart at full stretch, more than the 160 contact radius: no hit, clash or pin could ever happen. Bases are now
   at ±600 (tips 500 apart at rest, both can cross the center line). `[VERIFY:G1]` sets the real numbers.
2. **With the bible's Grip costs nobody can pin after 0:15 (run A).** From Sweaty Palms a Pin costs 15 × 1.5 = 22.5
   Grip with no regen, and most thumbs are below that; a pin you can't afford Slips you and is cancelled. Result: only 1% of
   bouts end by a fall after 0:18, and two-thirds are decided by the bell. **Tuning pass 1** (all `[TUNE]`
   numbers, no rule change): Pin 15 → 5 (a whiffed pin is already punished by 24 f of vulnerability), Jab 6 → 4,
   Lunge 18 → 13, Step 5 → 4, Retreat 8 → 6, Flank 12 → 9, Counter 10 → 7.
3. **The endgame still runs dry (run B).** Two careful bots hold about 50 Grip through the Opening Clash, spend it in
   a burst of pins at 0:15–0:19, then sit at ~6 Grip with nothing affordable; 48% of bouts
   reach the bell, and the center-line tiebreak decides 22% of all bouts. Run C (5 Grip/s trickle after 0:15) gives
   more late pins and fewer bells, but the bell is then decided on Grip far more often (36%), so it fails the variety
   check. **Not recommended as is.** Options for P2 tuning, in order of preference: (a) Kick-out zone and Sudden Grip
   pin beats so that late pins land more (cheap, no rule change); (b) refund Grip on a landed Press / Parry (rule
   change); (c) C's trickle at 2–3 Grip/s (rule change). The CD's phone test should decide whether a quiet last 10 s
   feels tense or dead.
4. **Slipping is a Grip refill.** A Slipped thumb comes back at 35 Grip, more than it usually has late in a bout. A
   player far from the opponent can slip on purpose (1 s locked, 0.5 s vulnerable) and come back richer. The bots
   never do it; humans will find it. Proposed fix (P2): recover at `min(35, Grip before the slip + 15)`.
5. **The clash rule as written makes Counters nearly useless (run D).** §4.5 says the side whose *active* frames
   started ≥ 4 f later wins a Parry. A Counter thrown on reaction (≥ 11 f after a Lunge starts; Counter startup 2 f)
   goes active 1–4 f after the Lunge's active, so it nearly always trades as an Even Clash: parries drop 75% (0.81 →
   0.20 per bout) and bouts drag to the bell. The sim compares *move start* instead (who committed later), which is
   what "Lunges can be reacted to with a Counter" needs. **This needs the CD's OK** (decision D8 below).
6. **Trap Artist fails the style gate** (42.3–45.4% against every other style). Its −1, Max Grip 85, costs it 15 Grip
   at the bell, in the kick-out sweet zone and against slips; its +1 (a 40% reversal zone) only matters when it is
   pinned with > 50 Grip, which is rare. Per C16 it either slips to 1.1 or its −1 is softened (suggest Max Grip 92, then re-run).
7. **Lightning (fast reactions) is the strongest bot** (64–82% against the others) and **Professor is weaker than
   designed** (36% vs Lightning). Professor's model needs ~6 observed moves before it predicts, and its predictions
   feed only Counters and Lunge choice. Bot v2 (P2): Professor should also time Counters on predicted Lunges and bait
   with predicted whiffs. Coach is the weakest at 18–30%, as intended for onboarding.
8. **Bout length is bimodal.** About 19% of bouts end in the first 6 s (an opening Lunge pressed a slow reactor,
   then the pin held), a second bump at 0:15–0:21, and 48% reach the bell. The median passes because of the mix, not
   because most bouts end mid-clock. P2 tuning should aim at a single peak around 0:15–0:25.
9. **Finish variety is healthy among falls** (shares of decisive bouts): Lunge 22%, Grip attrition (Slip → Pin) 13%,
   Counter (Parry → Pin) 12%, Reversal 5%. Flank is almost never used (0.35 per bout): its 8 f startup and lateral path rarely meet a tip that
   is straight ahead. Flank needs a role (P2: wider arc or contact along its path).

## Decisions needed from the CD (rules of play)

| ID | Question | Options | Recommendation |
|---|---|---|---|
| **D8** | Clash timing (§4.5): which "later" decides a Parry? | **A** move start (who committed later): Counters on reaction parry · **B** active start (bible text): parries 75% rarer | **A**. Effort: none (already built, one config switch). Quality: Counters become the real answer to Lunges the bible describes. |
| **D9** | Late-bout Grip (§4.7): Sweaty Palms stops regen. Keep? | **A** keep (bible) and tune pins / kick-out first · **B** trickle 2–3 Grip/s after 0:15 · **C** Grip refund on a landed Press / Parry | **A** for now; decide on the phone in P2. Effort: A none, B/C small. Quality: B/C liven the endgame but shift wins to "who has more Grip at the bell". |

Everything else above is `[TUNE]` and goes into the P2 tuning passes without a decision.

## What the research must confirm

| Number(s) in `config.ts` | Today | Source job |
|---|---|---|
| `world.baseY`, `world.baseX` (base arrangement, distance) | ±600, 0 (square on) | G1 |
| `world.halfWidth` (surface) | ±1000 | G1 |
| `world.reach`, `world.restReach` | 850, 350 | B1, G1 |
| move frame data (`moves.*.s/a/r`) | bible §4.3 | A1, B1 |
| `pin.beatFrames`, `pin.arcPeriod`, kick-out zone | 30 f, 36 f, 8% + 22% × Grip | C1 |

## Detailed runs

The four full outputs (style and bot matrices, histograms, per-bout event rates) are in [`runs/`](runs/):
[A](runs/A-baseline.md) · [B](runs/B-tuning-pass-1.md) · [C](runs/C-late-regen.md) · [D](runs/D-literal-clash.md).
Run B, the committed config, in full:

#### Run B: tuning pass 1 (committed config)

20,000 bot-vs-bot bouts · seed 1 · config as committed · 3.4 s wall time

| §16.4 gate | Target | Result | |
|---|---|---|---|
| Median bout length | 15–25 s | 22.7 s (p10 3.2, p90 30.0) | PASS |
| Every style pair | 45–55% | worst: heavyKnuckle vs trapArtist 57.7% | FAIL |
| No move family > 35% of winning finishes | ≤ 35% | top: bell: Grip lead 25.3% | PASS |
| Seat bias (P1 win share) | 50% | 49.9% | PASS |

**How bouts end:** fall (pin) 52.3% · bell on Grip 25.3% · bell on center line 22.3% · draw 0.1%

**Bout length** (3-second buckets):

```
 0– 3s   7.6% █████
 3– 6s  11.5% ███████
 6– 9s   2.6% ██
 9–12s   5.1% ███
12–15s   4.2% ███
15–18s   7.5% █████
18–21s   9.2% █████
21–24s   3.3% ██
24–27s   1.1% █
27–30s   0.1% 
  bell   47.7% █████████████████████████████
```

**Winning finishes by move family** (share of decisive bouts):

| Family | Share |
|---|---|
| bell: Grip lead | 25.3% |
| bell: center line | 22.4% |
| lunge | 21.8% |
| grip | 12.6% |
| counter | 11.7% |
| reversal | 4.9% |
| pin | 0.7% |
| flank | 0.6% |

**Style matrix** (row style's win share vs column style; draws count ½; both seats, all bots):

| | classic | quickSlip | heavyKnuckle | trapArtist |
|---|---|---|---|---|
| **classic** | 50.0% | 49.1% | 48.9% | 55.4% |
| **quickSlip** | 50.9% | 50.0% | 48.2% | 54.6% |
| **heavyKnuckle** | 51.1% | 51.8% | 50.0% | 57.7% |
| **trapArtist** | 44.6% | 45.4% | 42.3% | 50.0% |

**Bot matrix** (row bot's win share vs column bot):

| | coach | hustler | lightning | professor |
|---|---|---|---|---|
| **coach** | 50.0% | 30.1% | 18.5% | 28.4% |
| **hustler** | 69.9% | 50.0% | 28.2% | 56.9% |
| **lightning** | 81.5% | 71.8% | 50.0% | 64.1% |
| **professor** | 71.6% | 43.1% | 35.9% | 50.0% |

**Per-bout event rates:**

moveStart jab 15.94 · whiff jab 8.29 · hitNudge 5.70 · moveStart lunge 5.37 · clashEven 4.86 · moveStart counter 3.75 · moveStart pin 3.05 · pinLanded 2.81 · pinRingOn 2.58 · kickOut 2.35 · whiff counter 2.01 · hitPress 1.93 · moveStart step 1.92 · fumble 1.80 · moveStart tuck 1.72 · gritReady 1.55 · beat 1.52 · kickOutMiss 1.26 · slip 0.98 · parry 0.81 · gritUsed 0.74 · whiff lunge 0.51 · reversal 0.36 · moveStart flank 0.35 · whiff flank 0.29 · moveStart retreat 0.21 · whiff pin 0.21 · cancel 0.04 · stallWarning 0.00

