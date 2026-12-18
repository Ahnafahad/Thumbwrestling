### Run D: pass 1 with the literal clash rule (later ACTIVE start wins)

20,000 bot-vs-bot bouts · seed 1 · overrides `clash.timingRef=activeStart` · 3.6 s wall time

| §16.4 gate | Target | Result | |
|---|---|---|---|
| Median bout length | 15–25 s | 30.0 s (p10 3.6, p90 30.0) | FAIL |
| Every style pair | 45–55% | worst: heavyKnuckle vs trapArtist 55.6% | FAIL |
| No move family > 35% of winning finishes | ≤ 35% | top: bell: Grip lead 29.3% | PASS |
| Seat bias (P1 win share) | 50% | 50.5% | PASS |

**How bouts end:** fall (pin) 44.5% · bell on Grip 29.3% · bell on center line 26.1% · draw 0.1%

**Bout length** (3-second buckets):

```
 0– 3s   5.0% ███
 3– 6s  10.1% ██████
 6– 9s   1.8% █
 9–12s   3.8% ██
12–15s   3.2% ██
15–18s   6.0% ████
18–21s   8.9% █████
21–24s   4.0% ██
24–27s   1.5% █
27–30s   0.1% 
  bell   55.5% █████████████████████████████████
```

**Winning finishes by move family** (share of decisive bouts):

| Family | Share |
|---|---|
| bell: Grip lead | 29.3% |
| bell: center line | 26.1% |
| lunge | 22.0% |
| grip | 14.1% |
| counter | 4.0% |
| reversal | 3.1% |
| pin | 0.7% |
| flank | 0.6% |

**Style matrix** (row style's win share vs column style; draws count ½; both seats, all bots):

| | classic | quickSlip | heavyKnuckle | trapArtist |
|---|---|---|---|---|
| **classic** | 50.0% | 49.1% | 48.5% | 55.0% |
| **quickSlip** | 50.9% | 50.0% | 49.7% | 54.6% |
| **heavyKnuckle** | 51.5% | 50.3% | 50.0% | 55.6% |
| **trapArtist** | 45.0% | 45.4% | 44.4% | 50.0% |

**Bot matrix** (row bot's win share vs column bot):

| | coach | hustler | lightning | professor |
|---|---|---|---|---|
| **coach** | 50.0% | 28.4% | 20.7% | 30.4% |
| **hustler** | 71.6% | 50.0% | 35.5% | 59.8% |
| **lightning** | 79.3% | 64.5% | 50.0% | 62.5% |
| **professor** | 69.6% | 40.2% | 37.5% | 50.0% |

**Per-bout event rates:**

moveStart jab 17.07 · whiff jab 8.83 · clashEven 6.83 · hitNudge 6.09 · moveStart lunge 6.03 · moveStart counter 4.08 · pinRingOn 2.82 · moveStart pin 2.72 · pinLanded 2.46 · whiff counter 2.21 · moveStart step 2.11 · hitPress 2.09 · kickOut 2.03 · moveStart tuck 1.73 · fumble 1.67 · gritReady 1.63 · beat 1.31 · slip 1.20 · kickOutMiss 1.14 · gritUsed 0.69 · whiff lunge 0.61 · moveStart flank 0.39 · whiff flank 0.32 · reversal 0.27 · whiff pin 0.23 · moveStart retreat 0.23 · parry 0.20 · cancel 0.04 · stallWarning 0.00

