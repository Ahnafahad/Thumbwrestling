### Run C: pass 1 + Grip regen 5/s after 0:15 (rule change, CD decision)

20,000 bot-vs-bot bouts · seed 1 · overrides `clock.lateRegenPerFrame=50` · 3.3 s wall time

| §16.4 gate | Target | Result | |
|---|---|---|---|
| Median bout length | 15–25 s | 21.8 s (p10 3.2, p90 30.0) | PASS |
| Every style pair | 45–55% | worst: heavyKnuckle vs trapArtist 56.9% | FAIL |
| No move family > 35% of winning finishes | ≤ 35% | top: bell: Grip lead 35.7% | FAIL |
| Seat bias (P1 win share) | 50% | 50.0% | PASS |

**How bouts end:** fall (pin) 60.7% · bell on Grip 35.7% · bell on center line 3.7% · draw 0.0%

**Bout length** (3-second buckets):

```
 0– 3s   7.6% █████
 3– 6s  11.5% ███████
 6– 9s   2.6% ██
 9–12s   5.1% ███
12–15s   4.2% ███
15–18s   7.5% █████
18–21s   9.7% ██████
21–24s   6.0% ████
24–27s   4.6% ███
27–30s   1.7% █
  bell   39.4% ████████████████████████
```

**Winning finishes by move family** (share of decisive bouts):

| Family | Share |
|---|---|
| bell: Grip lead | 35.7% |
| lunge | 22.1% |
| grip | 20.4% |
| counter | 11.7% |
| reversal | 5.1% |
| bell: center line | 3.7% |
| pin | 0.8% |
| flank | 0.6% |

**Style matrix** (row style's win share vs column style; draws count ½; both seats, all bots):

| | classic | quickSlip | heavyKnuckle | trapArtist |
|---|---|---|---|---|
| **classic** | 50.0% | 49.4% | 48.6% | 55.3% |
| **quickSlip** | 50.6% | 50.0% | 48.7% | 53.9% |
| **heavyKnuckle** | 51.4% | 51.3% | 50.0% | 56.9% |
| **trapArtist** | 44.7% | 46.1% | 43.1% | 50.0% |

**Bot matrix** (row bot's win share vs column bot):

| | coach | hustler | lightning | professor |
|---|---|---|---|---|
| **coach** | 50.0% | 30.3% | 15.8% | 32.2% |
| **hustler** | 69.7% | 50.0% | 25.2% | 63.8% |
| **lightning** | 84.2% | 74.8% | 50.0% | 80.1% |
| **professor** | 67.8% | 36.2% | 19.9% | 50.0% |

**Per-bout event rates:**

moveStart jab 19.62 · whiff jab 10.25 · hitNudge 7.24 · moveStart lunge 5.59 · clashEven 5.12 · moveStart counter 4.02 · moveStart pin 3.31 · moveStart tuck 3.15 · pinRingOn 3.07 · pinLanded 3.04 · kickOut 2.49 · moveStart step 2.22 · whiff counter 2.06 · hitPress 2.04 · fumble 1.91 · slip 1.83 · beat 1.82 · gritReady 1.55 · kickOutMiss 1.43 · parry 0.83 · gritUsed 0.82 · whiff lunge 0.50 · moveStart flank 0.39 · reversal 0.36 · whiff flank 0.32 · moveStart retreat 0.25 · whiff pin 0.24 · cancel 0.04 · stallWarning 0.00

