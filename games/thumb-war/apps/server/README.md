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
| `POST /player` | anonymous account → `{playerId, deviceSecret, profile, ticket}`; the secret is shown once |
| `GET /player` | own profile and a fresh ticket |
| `POST /player/purchase`, `claim`, `equip`, `flag`, `backup` | profile operations, bodies as in `packages/meta/README.md`; `claim` also takes `{all: true}` |
| `DELETE /player` | erase the account for good → `{deleted: true}`. A repeat gives 401, which the client can treat as done |
| `POST /player/import` `{code, newDeviceSecretHash}` | move an account to a new device |
| `POST /verify` `Authorization: Bearer <token>` | binary replay → re-simulated → `pending` / `verified` / `disputed` / `invalid` |

Message types: `packages/net/src/signaling.ts`. Room tokens are HMAC-SHA256 (`ROOM_SECRET`), 15 min. The room picks the
match **seed**; replays must carry it. Each slot may submit one replay; the result is `verified` only when both replays are
byte-identical and re-simulate cleanly. Trophies and coins are paid only from the room's `final` record.

Security model, limits and open risks: [`docs/SECURITY.md`](../../docs/SECURITY.md). All caps live in `src/limits.ts`.
- `/mm` and `/room` accept `&v=<simVersion>`; mismatches get error `version_unsupported` / `version_mismatch` and close code 4002.
- Repeating the same `/verify` upload returns the current status, which is how the first uploader learns the outcome.
- Browsers on another origin need `ALLOWED_ORIGINS`.

## Accounts and rewards
- Player routes need `Authorization: Bearer <playerId>.<deviceSecret>` (not `create` and `import`).
- To be paid, play with a ticket: `/mm?ticket=…`, or `Authorization: Bearer <ticket>` on `/friend` and `/friend/:room/join`. Tickets
  last 6 hours; a bad one gives `ticket_invalid`. Without a ticket the match works but pays nobody.
- `/verify` adds `reward` once verified: the receipt, `{pending: true}` while a payout is being retried, or `{error}`.
- **Payouts are off unless the variable `PAYOUTS` is `on`.** While off, `reward` is `{error: 'PAYOUTS_OFF'}`. Past the repeat-opponent limit
  (`src/anti-farm.ts`) it is `{error: 'REPEAT_OPPONENT'}`.
- Payout path: `room.ts` records what to report with the verdict → `PlayerDO.recordMatch` → alarm retries. No route reaches it.

## Free-tier budget
About 15 Durable Object requests and 15 rows written per paid match, so **about 6,600 matches a day**. Measured, with sources:
[`evidence/load-test.md`](evidence/load-test.md).

## Commands
```
npm test -w @thumb-war/server        # Miniflare (real workerd): routes, DOs, limits + two-browser end-to-end match
npm run load -w @thumb-war/server       # load and cost test → evidence/ (about 45 s)
npm run dev -w @thumb-war/server     # wrangler dev --local (needs .dev.vars from .dev.vars.example)
npm run build:check -w @thumb-war/server   # wrangler dry-run bundle, no account needed
```
`src/sim-registry.ts` is empty until `packages/sim` lands: then register it there and `/verify` works for real.
