### Run B: tuning pass 1 (committed config)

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

