# Load and cost test, 2026-12-22

Run with `npm run load -w @thumb-war/server` (about 45 s). Raw numbers: `load-test.json`. Everything is local: Miniflare/workerd
on 4 shared Xeon cores, mock sim, no Cloudflare account. **Costs per match are counts and carry over to production.
Latency and CPU are from this machine and do not.**

## What was simulated
400 players with accounts, arriving over 10 s, mixed Bo1 / Bo3 / Any. Each one queued, exchanged a 2.3 KB SDP, said bye and
uploaded a replay. All 200 matches ended `verified` with no errors, and **all 400 players were paid exactly once**
(payouts switched on for the test). Rooms then
expired, so their deletion is included.

## Cost of one paid match
| Resource | Per match | Free limit per day | Matches per day |
|---|---|---|---|
| Durable Object rows written | 15.06 | 100,000 [1] | **6,640** |
| Durable Object requests, every WebSocket message counted | 15.02 | 100,000 [1] | 6,658 |
| Durable Object requests, messages at 20:1 | 9.32 | 100,000 [1] | 10,730 |
| Worker requests | 6 | 100,000 [2] | 16,667 |
| Durable Object rows read | 28 | 5,000,000 [1] | 178,000 |

Matches cost the same with payouts off, because they are still counted per account. Reporting to both players adds 2 requests and 3 rows; without accounts a match cost 13.0 requests and 12.1 rows (first run).

**The free tier runs out at about 6,600 matches a day**, whichever way WebSocket messages are billed, because rows written is
the limit. At an assumed 10 online matches and 3 profile requests per player per day, that is about **1,270 daily players**.
`deleteAll()` is not priced in the docs; it is counted here as one row per stored key.
Failed requests, retries and page traffic come on top.

## Accounts and storage
| | Cost |
|---|---|
| New account | 1 request, 1 row, 760 bytes |
| Profile read | 1 request, 1 row read |
| Purchase, claim, equip, flag, backup | 1 request, 1 row written (repeats write nothing) |
| Player with 10 matches a day | about 16 KB (estimate: 14 days of results at 94 bytes, measured in `packages/meta`, plus a day of opponents) |

5 GB [1] holds about 300,000 such players or 6.5 million idle accounts, so storage is not the limit.

## Awake time (duration): the number to check first after a deploy
The free limit is 13,000 GB-s per day [1]. Objects are billed as 128 MB, so one second awake costs 0.125 GB-s.
- The docs say objects that are "idle and eligible for hibernation are not billed for duration" [1]. Then a match costs almost
  nothing: handlers were busy for about 10 ms per match.
- If the 10 s before an object hibernates [3] were billed after all, a match would cost about 6.25 GB-s (five wake-ups: signaling,
  results, expiry and the two players) and a matchmaker that never sleeps 10,800 GB-s per day. That leaves room for only **about 350 matches a day**.
  This is a worst case that contradicts the docs; the dashboard will settle it on day one.

## The matchmaker's idle cost
| One player waiting alone | Before (alarm every 2 s) | After (alarm when something can change) |
|---|---|---|
| Alarms in 25 s | 12 (calculated) | **1** (measured) |
| If someone is always waiting, per day | 43,200 requests + 43,200 rows, awake all day | about 1 per 60 s of waiting: 1,440 + 1,440 |

A full queue (500 waiting, nobody matchable yet) still answers a join in 4 ms; the 501st socket gets 503.

## CPU
- All of workerd, including Miniflare's own overhead: 26 ms per match, spread over 6 HTTP requests, 6 messages, 2 payouts and 1 alarm.
- Re-simulating one bout with the **real** `packages/sim` (integration branch `46a0fab`, 400 random-input bouts, Node on this machine):
  1.7 ms median, 5.3 ms p95, 46 ms worst (an outlier; the cause was not investigated). A match is at most 5 bouts and 2 uploads.
- `/verify` simulates inside the Durable Object, whose limit is 30 s per request [4]. The Free plan's 10 ms limit [2] applies to
  the Worker, which only checks the token and forwards at most 16 KB. The docs do not say outright that the 30 s also holds
  on the Free plan; confirm it with one Bo3 upload on the first preview.

## Latency (local)
| | p50 | p95 | max |
|---|---|---|---|
| Queue to match | 43 ms | 81 ms | 10.0 s (format offer) |
| Match to SDP exchanged | 15 ms | 30 ms | 57 ms |
| `/verify`, payouts included | 7 ms | 15 ms | 34 ms |

## Sources (official Cloudflare docs, read 2026-12-22; page dates in brackets)
1. [Durable Objects pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/) (2026-12-11): 100,000 requests, 13,000 GB-s,
   5 million rows read, 100,000 rows written per day; 5 GB stored; each `setAlarm()` is one row written; 20:1 ratio for incoming
   WebSocket messages (the page does not say whether that includes the Free plan). Over a limit, operations fail. Reset at 00:00 UTC.
2. [Workers limits](https://developers.cloudflare.com/workers/platform/limits/) (2026-12-22): 100,000 requests per day, 10 ms CPU per request on Free.
3. [Durable Object lifecycle](https://developers.cloudflare.com/durable-objects/concepts/durable-object-lifecycle/) (2026-10-30).
4. [Durable Objects limits](https://developers.cloudflare.com/durable-objects/platform/limits/) (2026-11-13).
5. [Realtime TURN FAQ](https://developers.cloudflare.com/realtime/turn/faq/) (2026-12-18): 1,000 GB per month free, shared with SFU, then $0.05 per GB. At
   0.3 MB per relayed bout (bible §14) that is over 3 million bouts, so TURN is not the limit.
