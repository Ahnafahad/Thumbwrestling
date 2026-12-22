# Thumb War: backend and P2P security review

**Reviewed 2026-12-22** by session J: `apps/server` (including accounts and payouts) and the peer-to-peer match flow in `packages/net` (branch
`claude/thumb-war-server-hardening`, based on `claude/netcode-backend` at `03a1583`). Tested on local instances only; nothing is deployed.

**Verdict:** the server weaknesses found are fixed and covered by tests. **Two things block launch steps:** trophies must not go
live until results can be attributed to a player (R1, R2), and online play needs B's fix for the stall attack (P1).

## What we protect, and from whom
| Boundary | What the other side controls | What we rely on |
|---|---|---|
| Browser → Worker | Everything: headers, body, timing, address (within what they own) | Size caps, schemas, rate limits, signed tokens |
| Worker → Durable Object | Nothing; only the Worker can reach them | Internal headers built by the Worker |
| Player → player (WebRTC) | Every packet, and when it is sent | Packet validation, checksums, both replays agreeing |
| Free tier | Anyone can spend our daily quota | Cheap rejections, edge rule (R3) |

Accounts are anonymous: a random id plus a device secret. There are no cookies, emails or payments. Room ids are 128 random bits, so guessing one is not practical.
Tokens are HMAC-signed, bound to room, slot and format, and expire after 15 minutes (30 for a friend room's host).

## Findings in the server
"Failed first" means the regression test failed against the original code. Tests: `apps/server/test/hardening.test.ts`, `drills.test.ts`.

| ID | Severity | Weakness | Fix | Status |
|---|---|---|---|---|
| S2 | High | 500 sockets that never join closed Quick Match to everyone, for good | At most 4 places per address; silent sockets lose their place after 10 s | Fixed, failed first |
| S5 | High | A replay that crashes the sim returned 500 and didn't use up the attempt, so it could be repeated as often as the rate limits allow | Recorded as an invalid submission | Fixed, failed first |
| S12 | High | The 2 s matchmaker alarm kept the object awake: about 10,800 of 13,000 free GB-s a day while anyone waited | Alarm only when something can change | Fixed, measured |
| S6 | Medium | IPv6 users could change address to dodge every limit | Limits count per /64 | Fixed, failed first |
| S7 | Medium | Filling the limiter's table (10,000 addresses) reset everyone's limits | Only the stalest entry is dropped | Fixed, failed first |
| S8 | Medium | Any website could use our backend through its visitors | Same origin or `ALLOWED_ORIGINS` only. Scripts can fake this header | Fixed, failed first |
| S4 | Medium | A repeated upload got 409, so a lost response was final and the first uploader never learned the result | Same bytes return the current status; different bytes still 409 | Fixed, failed first |
| S9 | Medium | Exception text, which can quote client data, went to the logs | Logs carry fixed codes and error class names only | Fixed, failed first |
| S10 | Low | An old friend token could revive an expired room with a new seed | Friend tokens can't create rooms | Fixed, failed first |
| S13 | Low | A friend joining after 14 minutes had 1 minute before the room and its results were deleted | The clock restarts when the guest joins | Fixed, drill |
| S14 | Low | Different game versions were matched and would desync | Optional `&v=` on `/mm` and `/room`, refused with a clear code | Fixed, needs the client to send it |
| S11 | Low | Huge frames were answered instead of cut off | Over 64 KB closes the socket | Fixed, failed first |
| S1 | Low | Matching awaited between choosing and marking a pair; two events could pick the same player | Marked before the first await | Hardened; **could not be reproduced** with 40 simultaneous joins |
| S3 | Low | Same pattern in `/verify`: two different uploads could both be "first" | Check and store without a gap | Hardened; **could not be reproduced** with 6 parallel uploads |

Already sound in B's code: signature checks, message schemas, size caps, SDP roles, server-chosen seed, one result per slot, and
no winner unless both replays match.

## Accounts, shop and payouts
Built on `packages/meta`; tests in `apps/server/test/player.test.ts`. For most of these the safeguard was also removed on purpose
to confirm that a test fails.

| Threat | What stops it |
|---|---|
| A client submits its own reward | No route leads to the payout. Only a room pays, from its own record of a match both players agreed on |
| Paid twice (retry, simultaneous uploads, restart, lost answer) | The room id is the payment key, and the profile remembers it for 14 days |
| Crash between the two payouts | Verdict and debts are stored in one write; an alarm retries until both are paid, for up to 24 hours |
| Playing yourself, or an anonymous opponent, for rewards | Both players must have accounts, and different ones. Easily dodged with a second account: see R2 |
| Two purchases spending the same coins | One player's operations never overlap: no waiting between read and write |
| Stolen or guessed secret | 256-bit secret, only its hash is stored. A wrong secret and an unknown player get the same answer |
| Guessing a backup code | 80-bit key, 5 tries then 1 hour locked, plus 5 tries per address. Each code works once and cuts off the old device |
| Faking a low trophy count to get easy opponents | Matchmaking uses the count in a server-signed ticket (up to 6 hours old) |
| Broken economy table | The Worker refuses to start |

A stolen device secret gives full access until the owner imports a backup code. A player without one can't get the account back.
The ticket travels in the WebSocket URL; it can only be used to play, for 6 hours.

## Findings in the P2P flow (`packages/net`, owned by session B, reported 2026-12-22)
All three were reproduced with a hostile peer against the mock sim.

| ID | Severity | Weakness | Status |
|---|---|---|---|
| P1 | High | A peer that keeps sending packets without new inputs freezes the opponent. After 60 s the session still said "running"; the 3 s disconnect never fires | **Open**, with B |
| P2 | Medium | Invalid input bytes are accepted and end up in the honest player's replay, which `/verify` then rejects | **Open**, with B |
| P3 | High once trophies exist | One false checksum ends the match as "desynced" for both | **Open**, see R1 |
| P4 | Medium | The replay format holds 3 bouts and 16 KB, but the real sim plays up to 5 bouts in a Bo3 (draws are replayed), up to about 18 KB. Such honest matches can't be verified | **Open**, with B |

## Remaining risk
| ID | Severity | Risk | What it needs |
|---|---|---|---|
| R1 | High before trophies (P4 phase) | **A loser can always void a match**: quit, withhold the result, fake a desync or upload a different replay. The result stays `pending` or `disputed` and names no winner | Each player signs their input stream, so one replay proves both sides. Until then unverified matches pay nothing, so a sore loser can deny the winner's reward |
| R2 | High before trophies | Two cooperating clients, or one person with two accounts, can produce valid wins and be paid for them | Limits on repeat opponents, a daily coin cap (`dailyMatchCoinCap` exists, currently off) |
| R3 | High at launch | Anyone can send 100,000 junk requests and end the day's quota; even rejected requests count. The game fails closed, with no bill | One free Cloudflare rate-limiting rule (by IP, 10 s window). Needs the account (D5); rules are set per zone, so probably a custom domain |
| R4 | Medium | **Players see each other's IP address**; that is how WebRTC connects directly | Say so in the privacy notice. With TURN available, offer "hide my IP" (relay only). **Creative Director decision** |
| R5 | Medium | No TURN yet (D5): players behind strict NATs can't connect. They get a clear error after the timeout | TURN credentials per match, short lifetime |
| R6 | Low | Rollback lets a modified client see up to 8 frames of the opponent's inputs before sending its own; bots can't be detected | Accepted in P2P; look for patterns in verified replays |
| R7 | Low | Limits per address also hit shared networks: 6 Quick Match attempts a minute, 4 waiting at once | Watch 429s after launch, then tune |
| R9 | Low | No way to delete an account yet, and unused accounts are never cleaned up | A delete route; needed for the privacy notice |
| R10 | Low | New accounts are limited to 5 per hour per address, which a school or event could hit | Tune after launch |
| R8 | Low | The room token is in the WebSocket URL, so it could appear in request logs | Logging is off in `wrangler.jsonc`; keep it off or strip queries |

**Personal data:** the Worker uses the IP address in memory for rate limits. The matchmaker sees only a keyed hash, dropped with the socket.
An SDP, which contains IP addresses, is stored only while the other player is absent, and at most until the room is deleted.

## Failure drills
| Drill | Result |
|---|---|
| Guest drops after the offer | Host is told, offers again, handshake completes |
| Host drops while the answer is on its way | Answer is held and delivered on reconnect |
| Both reconnect at once | Same seed, fresh handshake works (4 connections per player) |
| Server restart | Rooms, held offers and results survive. Waiting players must rejoin the queue |
| Opponent withholds the result | Stays `pending`; room is deleted on time and can't be revived |
| No direct path and no TURN (two real browsers) | "WebRTC connect timeout" on both sides; the same room works once a path exists |
| Version mismatch | Refused before WebRTC starts |
| Clock skew: ±2 minutes between servers, 5 hours between players, one clock 0.5% fast | No effect |

**For the client (session D):** send `&v=<simVersion>`; make a new offer whenever `peer present: true` arrives before the channel is
open; rejoin the queue if its socket closes without a match; send `join` straight after connecting. Local workerd did not deliver
a server-side close to a socket that had never sent anything, so don't rely on seeing it.

## Cost
About 6,600 matches a day, or 1,270 daily players, fit in the free tier (`apps/server/evidence/load-test.md`).

## Before launch
1. P1, P2 and P4 fixed and retested with the real sim registered in `sim-registry.ts`. This review used the mock sim.
2. R1 and R2 designed before trophies go live. **The payout code already awards the `[DESIGN]` placeholder amounts** for verified
   Quick Matches, so don't launch with it before then.
3. On the first deploy (D5): set `ROOM_SECRET`, `ALLOWED_ORIGINS` and the edge rule; check billed duration and verify CPU.
4. Accepting any open risk is the Creative Director's call.
