# @thumb-war/server

Cloudflare Worker + Durable Objects for Thumb War (bible §13.4, §14). **Local only:** no Cloudflare account, no login,
no deploy until decision D5. Gameplay traffic is peer-to-peer; the server only matches, signals and verifies.

## Routes
| Route | Purpose |
|---|---|
| `GET /health` | liveness |
| `GET /ice` | ICE servers (STUN `stun.cloudflare.com`; TURN credentials need the account, D5) |
| `GET /mm` (WebSocket) | Quick Match → `MatchmakerDO`: `{t:'join', pref:'bo1'|'bo3'|'any', trophies}` → `{t:'match', room, token, slot, fmt}` |
| `POST /friend` `{fmt}` | create a friend room → `{room, token, fmt, link:'/f/<room>?fmt=…'}` |
| `POST /friend/:room/join` | claim the guest slot (once) → `{room, token, fmt}` |
| `GET /room/:room?token=` (WebSocket) | signaling → `RoomDO`: `joined {slot, fmt, seed}`, `peer`, `sdp` relay (slot 0 offers) |
| `POST /verify` `Authorization: Bearer <token>` | binary replay → re-simulated → `pending` / `verified` / `disputed` / `invalid` |

Message types: `packages/net/src/signaling.ts`. Room tokens are HMAC-SHA256 (`ROOM_SECRET`), 15 min. The room picks the
match **seed**; replays must carry it. Each slot may submit one replay; the result is `verified` only when both replays are
byte-identical and re-simulate cleanly. Trophies/coins (PlayerDO) are P4 and must only read the room's `final` record.

## Free-tier budget (DO: 100k requests/day, each inbound WebSocket message counts)
| Item | Requests |
|---|---|
| Matchmaker: 2 upgrades + 2 joins | 4 |
| Room: 2 upgrades + 2 SDP + 2 bye | 6 |
| Verify: 2 uploads | 2 |
| **One Quick Match (measured in `test/server.test.ts`)** | **12** |
| Matchmaker alarm while someone waits | ≤ 1 per 2 s |
| Room TTL alarm | 1 per room |

≈ 13–14 per match → **~7,000 matches/day** inside 100k. The matchmaker alarm is the one cost that grows with idle waiting,
not with matches (see PROJECT_STATUS follow-ups).

## Commands
```
npm test -w @thumb-war/server        # Miniflare (real workerd): routes, DOs, limits + two-browser end-to-end match
npm run dev -w @thumb-war/server     # wrangler dev --local (needs .dev.vars from .dev.vars.example)
npm run build:check -w @thumb-war/server   # wrangler dry-run bundle, no account needed
```
`src/sim-registry.ts` is empty until `packages/sim` lands: then register it there and `/verify` works for real.
