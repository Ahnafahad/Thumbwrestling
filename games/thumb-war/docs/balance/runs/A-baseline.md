### Run A: baseline (bible Grip costs)

20,000 bot-vs-bot bouts · seed 1 · overrides `moves.jab.cost=6 moves.lunge.cost=18 moves.retreat.cost=8 moves.step.cost=5 moves.flank.cost=12 moves.counter.cost=10 moves.pin.cost=15` · 3.6 s wall time

| §16.4 gate | Target | Result | |
|---|---|---|---|
| Median bout length | 15–25 s | 30.0 s (p10 3.1, p90 30.0) | FAIL |
| Every style pair | 45–55% | worst: classic vs trapArtist 54.3% | PASS |
| No move family > 35% of winning finishes | ≤ 35% | top: bell: Grip lead 45.6% | FAIL |
| Seat bias (P1 win share) | 50% | 50.0% | PASS |

**How bouts end:** fall (pin) 33.6% · bell on Grip 45.5% · bell on center line 20.7% · draw 0.1%

**Bout length** (3-second buckets):

```
 0– 3s   8.7% █████
 3– 6s  12.4% ███████
 6– 9s   1.6% █
 9–12s   3.5% ██
12–15s   2.3% █
15–18s   4.3% ███
18–21s   0.7% 
21–24s   0.1% 
24–27s   0.0% 
27–30s   0.1% 
  bell   66.4% ████████████████████████████████████████
```

**Winning finishes by move family** (share of decisive bouts):

| Family | Share |
|---|---|
| bell: Grip lead | 45.6% |
| bell: center line | 20.7% |
| lunge | 15.4% |
| counter | 10.1% |
| reversal | 4.9% |
| grip | 1.9% |
| pin | 0.8% |
| flank | 0.6% |

**Style matrix** (row style's win share vs column style; draws count ½; both seats, all bots):

| | classic | quickSlip | heavyKnuckle | trapArtist |
|---|---|---|---|---|
| **classic** | 50.0% | 48.6% | 51.6% | 54.3% |
| **quickSlip** | 51.4% | 50.0% | 49.8% | 53.6% |
| **heavyKnuckle** | 48.4% | 50.2% | 50.0% | 53.5% |
| **trapArtist** | 45.7% | 46.4% | 46.5% | 50.0% |

**Bot matrix** (row bot's win share vs column bot):

| | coach | hustler | lightning | professor |
|---|---|---|---|---|
| **coach** | 50.0% | 37.3% | 26.9% | 40.1% |
| **hustler** | 62.7% | 50.0% | 26.9% | 66.3% |
| **lightning** | 73.1% | 73.1% | 50.0% | 73.1% |
| **professor** | 59.9% | 33.7% | 26.9% | 50.0% |

**Per-bout event rates:**

moveStart jab 17.87 · whiff jab 8.64 · hitNudge 7.43 · moveStart lunge 4.28 · clashEven 4.24 · pinRingOn 3.16 · moveStart tuck 3.16 · moveStart counter 3.10 · slip 2.07 · moveStart pin 1.88 · moveStart step 1.71 · pinLanded 1.71 · whiff counter 1.68 · hitPress 1.61 · kickOut 1.44 · gritReady 1.41 · fumble 1.07 · beat 0.96 · kickOutMiss 0.78 · parry 0.58 · gritUsed 0.44 · whiff lunge 0.36 · moveStart flank 0.34 · whiff flank 0.28 · reversal 0.25 · moveStart retreat 0.21 · whiff pin 0.14 · cancel 0.04 · stallWarning 0.00

