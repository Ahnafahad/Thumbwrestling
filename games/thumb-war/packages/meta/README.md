# @thumb-war/meta — meta-progression & persistence engine

Pure, deterministic TypeScript (zero runtime deps) for bible §4.9, §11, §13.4, §14, §15.4:
profile schema + migrations, anonymous device identity + backup codes, and idempotent ledgers for
trophies, Grip Coins, Trophy Road, inventory/equip and the shop. **No real money anywhere** (C19; D6 open).

It is the engine only. **Every economy number is a `[DESIGN]` placeholder in [`src/config.ts`](src/config.ts)**
(bible values where the bible has them). The designer owns that table; the engine owns safety.

```
npm test -w @thumb-war/meta            # unit + property tests (vitest + fast-check)
npm run typecheck -w @thumb-war/meta
npm run econ-sim -w @thumb-war/meta -- --seasons 200 --days 30 [--config table.json] [--out evidence/x]
```

## Guarantees (tested)
- Balances (coins, trophies) never go negative; coins are conserved (`coins = earned − spent`).
- Every operation is **idempotent**: results keyed by match id, purchases by a client purchase id,
  milestone claims by milestone id. A duplicated or replayed request returns `duplicate: true` and changes nothing.
- Results older than the idempotency window (default 14 d) are refused (`RESULT_EXPIRED`), so an id pruned
  from the ledger can never be paid again. If the ledger is at its hard cap, new operations are refused (`LEDGER_FULL`) rather than forgetting an id.
- Beginner protection: a loss never takes a player below their tier floor in the first `protectedTierCount` tiers.
- Profiles are plain JSON, versioned, validated on load; newer schemas are refused; never half-loaded.
- No PII: an 80-bit random player id, SHA-256 hashes of secrets, numbers and content ids. Nothing else.
- Pure: no `Date.now`, no `Math.random`, no I/O. Time (`ctx.now`) and randomness (byte arrays) are injected.

## Wiring it into `apps/server` (PlayerDO)

```ts
import { createProfile, deserializeProfile, serializeProfile, applyVerifiedResult, purchase,
  claimMilestone, claimAllMilestones, equip, setFlag, authenticate, exportBackup, importBackup,
  parseBackupCode, newDeviceIdentity, toClientView, DEFAULT_CONFIG, validateConfig } from '@thumb-war/meta';

const config = DEFAULT_CONFIG;            // later: the designer's table; run validateConfig(config) at start-up and fail hard
const ctx = { now: Date.now(), config };  // the server clock is the only clock

// Account creation (Worker): random bytes from crypto.getRandomValues
const id = newDeviceIdentity(rand(10), rand(32));      // → { playerId, deviceSecret, deviceSecretHash }
// route to PlayerDO(id.playerId); store createProfile({ playerId, deviceSecretHash, now }, config)
// return { playerId, deviceSecret } to the client ONCE (it keeps the secret in IndexedDB)

// Every request: load → authenticate → operate → persist → respond
const loaded = deserializeProfile(row.json);           // ok | { error: CORRUPT_PROFILE | UNSUPPORTED_VERSION }
if (!authenticate(loaded.profile, body.deviceSecret)) return 401;
const r = purchase(loaded.profile, body, ctx);          // body is untrusted `unknown`; the engine validates it
if (r.profile) persist(serializeProfile(r.profile));   // persist whenever `profile` is present (ok, or backup-failure counters)
return r.ok ? json({ receipt: r.receipt, profile: toClientView(r.profile) }) : json({ error: r.error }, status(r.error.code));
```

| Endpoint (suggested) | Function | Who calls it |
|---|---|---|
| verified match result | `applyVerifiedResult(profile, { matchId, playerId, mode, format, outcome, endedAt, noTrophyLoss? }, ctx)` | **Only the server's verifier** after re-simulating (§14). Never a client. `matchId`, `endedAt`, `mode` come from the server's own match/room record; `noTrophyLoss` is set by the server for the §14 disconnect rule. Call once per player in the match. |
| buy | `purchase(profile, { purchaseId, itemId, expectedPrice }, ctx)` | client (authenticated). `purchaseId` = `crypto.randomUUID()` kept across retries. |
| claim | `claimMilestone(profile, { milestoneId }, ctx)` / `claimAllMilestones(profile, ctx)` | client |
| equip | `equip(profile, { slot, itemId \| null }, ctx)` | client |
| onboarding / settings flags | `setFlag(profile, { key, value }, ctx)` | client |
| backup export | `exportBackup(profile, rand(10), ctx)` → `{ code }` | client; show once |
| backup import | `parseBackupCode(code)?.playerId` → route to that PlayerDO → `importBackup(profile, { code, newDeviceSecretHash }, ctx)` | new device; it generates its own secret and sends only the hash |
| read profile | `toClientView(profile)` | client. **Never send the raw profile**: it contains credential hashes and the ledger. |

Error codes → HTTP (suggested): `INVALID_INPUT` 400 · `AUTH_FAILED`/`BACKUP_MISMATCH` 401/403 · `WRONG_PLAYER` 403 ·
`UNKNOWN_*` 404 · `ALREADY_OWNED`/`IDEMPOTENCY_CONFLICT`/`PRICE_CHANGED`/`INSUFFICIENT_COINS`/`MILESTONE_NOT_REACHED`/`NOT_OWNED`/`NOT_FOR_SALE`/`TOO_MANY_FLAGS` 409 ·
`RESULT_EXPIRED`/`RESULT_FROM_FUTURE` 422 · `BACKUP_LOCKED`/`LEDGER_FULL` 429 · `CORRUPT_PROFILE`/`UNSUPPORTED_VERSION` 500 (alert).

### Server-side responsibilities the engine cannot enforce
1. **Serialize operations per player.** Load → operate → persist must not interleave. Use the DO's synchronous
   SQLite API (`ctx.storage.sql`) inside one request without `await` between read and write, or `blockConcurrencyWhile`.
2. **Trust boundary:** only the verifier calls `applyVerifiedResult`. Mismatched replays award nothing (§14).
3. **Rate-limit** backup import and account creation per IP in the Worker (the engine adds a per-player lockout).
4. **Never log** device secrets or backup codes. HTTPS only.
5. **Storage size (measured):** a new profile is ~0.6 KB; each ledger entry is ~94 B with a UUID match id
   (122 B worst case). A 40-matches/day player at the 14-day window holds ~560 entries ≈ 53 KB.
   `limits.maxLedgerEntries` = 10,000 caps the worst case at ~1.2 MB, under the DO's 2 MB value limit.

## For the designer (Astra)
- Edit `DEFAULT_CONFIG` in `src/config.ts` or pass a JSON table to the simulator with `--config`. Every number is labelled `[DESIGN]`; `validateConfig` rejects broken tables (CI runs it in `test/config.test.ts`).
- `npm run econ-sim -w @thumb-war/meta -- --out evidence/my-run` writes a per-day JSON and a Markdown summary
  (median and p10–p90 of trophies, coin balance, coins earned, cosmetics and styles owned, and when each Trophy Road milestone is reached).
- Player behaviour profiles (casual / regular / heavy / fixed 40-50-60% win rate) are simulation assumptions in
  `tools/econ-sim.ts`; pass your own with `--players players.json`.
- Baseline reports on the placeholder table: [`evidence/econ-sim-30d.md`](evidence/econ-sim-30d.md), [`evidence/econ-sim-90d.md`](evidence/econ-sim-90d.md).

Open design questions surfaced by the engine (not decided here): rewards for friend / vs-AI matches (placeholder: none);
draw values; whether a duplicate cosmetic reward is compensated (placeholder: no); whether to cap daily coins;
the asymmetric trophy table makes a 50% player climb (+3/match Bo1, +5/match Bo3) — see the simulation.

## Schema changes
Bump `CURRENT_SCHEMA_VERSION`, add a step to `PROFILE_MIGRATIONS` (keep every step forever) and freeze a real
old-version profile into `test/fixtures/profile-vN.json`; the fixture test loads every file through the chain.
