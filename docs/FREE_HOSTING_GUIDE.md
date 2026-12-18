# Free hosting guide

> Claude's cloud container is a **temporary development machine**, not hosting. Games need a real host to be playable by others.
> Free-tier limits change: **re-verify before every deployment decision** (`free-hosting` skill). Cloudflare DO and TURN figures were checked against Cloudflare docs on 2026-12-18; the other rows are from prior knowledge and **unverified**.
> **Never** deploy publicly, create accounts or enable billing without the CD's explicit approval.

| Option | Best for | Free limits (2026-12) | WebSockets | Persistence | Sleeps / cold start | Notes |
|---|---|---|---|---|---|---|
| **Cloudflare Workers Static Assets / Pages** | static browser games | generous static requests; free `*.workers.dev` / `*.pages.dev` subdomain | n/a | — | none | Studio default for static games |
| **Cloudflare Workers + Durable Objects (SQLite)** | rooms, matchmaking, turn-based multiplayer, profiles | Workers free plan; DO: **100k requests/day (incl. each WebSocket message)**, 13k GB-s/day, 5M rows read / 100k rows written per day, 5 GB storage (1 GB per object) | ✅ (hibernation API) | ✅ SQLite | fast | Limits fail closed (errors), no surprise bills on the free plan. Budget your messages |
| **Cloudflare Realtime TURN** | WebRTC relay fallback | 1,000 GB/month free (shared with SFU); STUN free and unlimited | n/a | — | — | Needs a Cloudflare account + TURN key (CD action) |
| **GitHub Pages** | public static games/demos | 1 GB site, 100 GB/month soft bandwidth | n/a | — | none | Repo must be public on free plans (or Pages from a public repo) |
| **itch.io** | distributing HTML5 games to players | free hosting, optional revenue share | n/a | — | none | `itch-publish` skill; good for jams |
| Supabase Free | Postgres/auth if truly needed | 500 MB DB; projects pause after inactivity | realtime ✅ | ✅ | **pauses** | Only if a relational DB is truly needed |
| Render / Railway free | Node servers (Colyseus/Socket.IO) | limited hours/credits; **sleeps** | ✅ | ephemeral | **slow cold starts** | Not suitable for real-time play on free tiers |
| Vercel Hobby / Netlify Free | static/serverless | generous | ❌ (no long-lived WS) | — | — | Vercel Hobby is **non-commercial only** |

## Choosing
1. Static single-player → Cloudflare static (or GitHub Pages / itch.io).
2. Turn-based online → Cloudflare static + Durable Object per room. Budget: messages per match × matches per day < 100k.
3. Real-time 1v1 → P2P WebRTC (+ TURN) for gameplay; DOs only for signaling/matchmaking (Thumb War model).
4. Real-time many-player authoritative → no reliable free option. Tell the CD before designing around it.

## Deploy & rollback (Cloudflare, once the CD approves and owns the account)
- Deploy: `npx wrangler deploy` (Workers) from the game's server app. The CD logs in (`wrangler login`) on a machine they control, or adds an API token via the secure credential form (never pasted into chat).
- Rollback: `npx wrangler rollback` to the previous version, or redeploy the previous git tag.
- After every deploy: run the post-deploy smoke playtest against the live URL (`release-game`).

## Abuse protection
Rate-limit room creation per IP in the Worker; validate every message; cap room lifetime; never expose admin routes; consider Turnstile for anonymous account creation if abused.
