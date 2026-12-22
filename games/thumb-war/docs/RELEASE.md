# Thumb War: CI, quality gates and releases

How every commit is checked, how a build becomes a preview or a public release, and how to undo one.
Sources: bible §13 (stack), §15 (budgets), §16 (quality gates), §18 (build order); `release-game` and
`free-hosting` skills; `docs/FREE_HOSTING_GUIDE.md`.

> **Nothing deploys today.** Decision **D5** (Cloudflare account) is DEFERRED. The deploy workflows sit inert in
> `infra/workflows/` and are locked three ways (see "Enabling deploys"). Claude never creates accounts, logs in,
> adds secrets or deploys. Public launch always needs the CD's explicit approval.

## 1. What runs on every commit: `.github/workflows/thumb-war.yml`

Triggers: pushes to `main`, `claude/**` and `local/**`, and pull requests, when they touch `games/thumb-war/**`.
The `discover` job reads `package.json` workspaces, so the workflow passes cleanly before and after each package
merges: a job whose package doesn't exist yet is **skipped**, not failed. When no game code exists at all, only
`discover` and `static` run.

| Job | Runs when | Gate (bible) | Fails on |
|---|---|---|---|
| `static` | always | release safety, licences | workflow lint errors (actionlint); deploy job without the D5 lock; account IDs or secrets in config; unlicensed or unlisted asset; non-allowlisted npm licence in the shipped client; a gate that can't fail (self-test) |
| `unit (<target>)` | one **parallel** job per target from `discover`: the root plus each workspace (sim, bots, input, net, audio, meta, tools/*, apps/client, apps/server: whichever exist) | §16.1 | that target's `typecheck` or `test` (`PROP_RUNS=500`), or its `build:check` (Worker `wrangler --dry-run`). A workspace script the root already runs (`npm -w …` in the root script, or `cd ../.. && vitest run <path>` inside the root vitest include) is **not run twice** |
| `browser (<target>)` | one parallel job per workspace with `test:browser` (tools/lab inspector, packages/audio demo, packages/net two-browser WebRTC, …) | §16.5 | that suite |
| `balance` | root has a `balance` script | §16.4 (draft) | never: a 2,000-bout report until the balance gate is final |
| `determinism` | `tests/golden/` exists | §16.2 | Node leg mismatch; Chromium or WebKit leg mismatch **or missing** (a browser that silently didn't run counts as a failure) |
| `netcode` | `packages/net` exists | §16.3 | fewer than 1,000 bouts, any desync or failed bout, rollback deeper than 8 f; the two-browser WebRTC check. Warns while the harness runs on the mock sim |
| `client` | `apps/client` exists | §16.5, §15.1, §16.7 | production build containing test hooks (`__GAME__`, `__TEST_HOOKS__`), source maps or dev files; initial download > 4 MB gz; app JS > 350 KB gz (three.js excluded); staged build failing a rehearsal smoke test; playtests failing; perf capture unable to run |

Artifacts (14 days): `reports/ci/` (bundle, perf, licence, smoke reports as JSON + Markdown, perf and smoke
screenshots), `apps/client/reports/` (playtest JSON/HTML, active-gameplay screenshots), `packages/net/evidence/`.
Each report's Markdown is also written to the job summary.

### Budgets: `tools/ci/budgets.json`
One file, every number cited to the bible or ART_DIRECTION §12; the stricter source wins. Change a number only
with a bible Decision Log row.

| Budget | Limit | Enforced |
|---|---|---|
| Initial download (everything reachable from `index.html` before any dynamic `import()`, incl. CSS fonts and assets named in initial chunks) | 4 MB gz | yes |
| App JS excluding the three.js chunk | 350 KB gz | yes |
| Draw calls per frame (p95; every pass and outline hull counts) | 60 | **report-only until P5** |
| Triangles on screen (largest colour pass, p95) | 60k | report-only until P5 |
| Asset texture memory (render targets reported separately) | 24 MB | report-only until P5 |
| Estimated GPU memory (textures + render targets + buffers) | 64 MB | report-only until P5 |
| Frame time, low quality, software GL (a floor, not a target) | p50 ≤ 400 ms, p95 ≤ 1000 ms (~2× the GitHub runner's measured p50 189 / p95 390 ms) | yes (catches catastrophic regressions only) |

Render budgets are the **P5 exit gate** (bible §18) and the client still uses stand-in art, so overruns show as
warning annotations. Flip `render.enforce` to `"fail"` in `budgets.json` at P5. Real-device 60 fps is the CD's
check on each preview (§16.7).

How render stats are measured: `perf-capture.mjs` wraps the WebGL2 context before the page loads and counts every
draw call, triangle (per framebuffer pass) and texture/buffer/renderbuffer allocation during a real vs-AI fight
in the test build. It doesn't depend on three.js bookkeeping (`renderer.info` resets on each `render()` call, so
with a post chain it reports only the last pass). The client's test-mode stats hook `window.__GAME__.renderer()`
is recorded beside it as a cross-check. The self-test proves the counts are exact on a known scene.

### Run any gate locally
From `games/thumb-war/` after `npm ci` (each script prints `✓`/`✗`, exits non-zero on failure, and writes
`reports/ci/<name>.{json,md}`):

```bash
node tools/ci/discover.mjs                          # what exists
node tools/ci/run-scripts.mjs typecheck             # root + every workspace
PROP_RUNS=500 node tools/ci/run-scripts.mjs test
npx vitest run tests/golden && CI=true npm run test:browser 2>&1 | tee reports/ci/determinism.log
node tools/ci/check-browser-legs.mjs reports/ci/determinism.log
npm run harness -w packages/net -- 1000 && node tools/ci/check-net-report.mjs packages/net/evidence/netcode-harness.json
npm run build -w apps/client && node tools/ci/check-prod-hooks.mjs apps/client/dist
node tools/ci/bundle-report.mjs apps/client/dist
npm run build:test -w apps/client && node tools/ci/perf-capture.mjs apps/client/dist-test   # --enforce = P5 mode
node tools/ci/check-licences.mjs
node tools/ci/check-release-config.mjs
node tools/ci/selftest.mjs                          # every gate passes good input and fails broken input
```

WebKit isn't installed in the cloud container (it needs host libraries), so the WebKit leg runs only in GitHub
Actions. Locally, `check-browser-legs.mjs --legs chromium` checks the Chromium leg.

## 2. Hosting (free tier): Cloudflare Workers

| Piece | Config | Notes |
|---|---|---|
| Web client | `infra/wrangler.toml`: Workers **Static Assets**, SPA fallback (friend links), no Worker script | Static asset requests are free and unmetered. `infra/static/_headers`: CSP (`script-src 'self'`), nosniff, no framing, immutable caching for hashed `/assets/*`, `no-cache` for entry points so a rollback takes effect immediately |
| Preview | `[env.preview]` → separate Worker `thumb-war-preview` | A broken preview can never touch production traffic |
| Backend | `apps/server/wrangler.jsonc` (owned by the net/server session) | RoomDO + MatchmakerDO (SQLite), `/verify`. Free plan: 100k DO requests/day, each WebSocket message counts (bible §14: ~10–20 per match) |

No account ID, zone ID or secret is in any file. `check-release-config.mjs` fails the build if one appears.

## 3. Release checklist (bible §16, `release-game`)

### Verify (on the exact commit to ship)
- [ ] `thumb-war` CI green on `main` for this commit: all jobs, **including WebKit**.
- [ ] Balance report (§16.4) within targets, or the CD accepts the listed deviations.
- [ ] Visual review (§16.6) of active-fight screenshots from the CI artifacts against ART_DIRECTION §14.
- [ ] Mobile review: real touch on a phone viewport (playtests) **plus the CD's real-device check on the preview** (§16.7): iPhone 11-class and Pixel 6a-class, 60 fps, audio unlock, safe areas.
- [ ] Budgets: bundle and perf reports read; from P5 on, `render.enforce = "fail"`.
- [ ] Licences: `check-licences.mjs` green; `assets/LICENSES.md` / credits screen updated for any CC-BY asset.
- [ ] Security review (§16.8) of `apps/server` before any online release: validation, rate limits, replay verifier, secrets.
- [ ] Trademark check on the name before public launch (bible D4).
- [ ] `PROJECT_STATUS.md` and a changelog entry written.

### Ship
1. Tag on `main`: `git tag thumb-war-vX.Y.Z <sha> && git push origin thumb-war-vX.Y.Z`.
2. **CD approval** naming the URL and provider (CLAUDE.md: public deployment always needs it).
3. Actions → `thumb-war-production` → Run workflow → tag. The `thumb-war-production` environment holds the job
   until the CD (required reviewer) approves.
4. The job re-verifies the tag (typecheck, tests, build, hook leak, budget, licences), stages the build
   (`_headers`, `version.json` with the commit SHA), deploys the server (only if `THUMB_WAR_DEPLOY_SERVER=enabled`)
   and then the client, and runs `smoke.mjs` against `THUMB_WAR_PRODUCTION_URL`, requiring the live
   `version.json` to match the tag's SHA.
5. Smoke fails → the job **rolls back automatically** (`wrangler rollback`) and fails.
6. Record version + URL + smoke report in `PROJECT_STATUS.md`.

## 4. Rollback

Workers keeps every uploaded version; a rollback is instant and needs no rebuild.

| Situation | Do |
|---|---|
| Smoke test failed during the release job | Automatic: the job runs `wrangler rollback` for each Worker it deployed. Check the run log |
| Problem found later (client) | From `games/thumb-war/`: `npx wrangler rollback --config infra/wrangler.toml --env="" -y -m "<reason>"` (previous version), or `npx wrangler versions list --config infra/wrangler.toml` then `npx wrangler rollback <version-id> …` |
| Problem found later (server) | `npx wrangler rollback --config apps/server/wrangler.jsonc --env="" -y -m "<reason>"`. Durable Object **storage is not rolled back**: a migration that changed SQLite schema needs a forward fix. Never ship a destructive DO migration without a tested forward and backward plan |
| Wrangler unavailable | Cloudflare dashboard → Workers → thumb-war → Deployments → previous version → Rollback |
| Bad tag | Re-run `thumb-war-production` with the previous good tag (rebuilds and redeploys it) |

After any rollback: run `node tools/ci/smoke.mjs <url> --expect-sha <sha of the version rolled back to>`, note it
in `PROJECT_STATUS.md`, open a fix on a branch. Entry points are served `no-cache`, so players get the rolled-back
build on their next load. Hashed assets of both versions stay valid.

## 5. Enabling deploys (after D5): CD steps, in order

Claude can't do any of these: they create accounts, hold secrets, or approve publishing.

1. Create the free Cloudflare account (D5) and note the `workers.dev` subdomain.
2. Create an API token: *My Profile → API Tokens → Create Token → "Edit Cloudflare Workers"* template, limited to
   this one account. No other scopes.
3. GitHub → repo Settings → Environments: create **`thumb-war-preview`** and **`thumb-war-production`**. On
   production add yourself as **required reviewer** and restrict it to tags matching `thumb-war-v*`.
4. Add environment secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` to both environments.
5. Add repository variables `THUMB_WAR_PREVIEW_URL` (`https://thumb-war-preview.<subdomain>.workers.dev/`) and
   `THUMB_WAR_PRODUCTION_URL` (`https://thumb-war.<subdomain>.workers.dev/`).
6. Ask Claude to copy `infra/workflows/thumb-war-{preview,production}.yml` into `.github/workflows/` (one PR you
   review). They still do nothing yet.
7. When you want previews to start: set repository variable **`THUMB_WAR_DEPLOY=enabled`**. Previews then deploy
   after each green `thumb-war` run on `main`. Set it to anything else to stop all deploys instantly.
8. Backend (P3+): `npx wrangler secret put ROOM_SECRET --config apps/server/wrangler.jsonc` on your machine, add
   a route or enable `workers_dev` in `apps/server/wrangler.jsonc`, then set `THUMB_WAR_DEPLOY_SERVER=enabled`.
9. Public launch: bible §18 P6 gate + your explicit go, then "Ship" above.

Cost guard: everything above is on Cloudflare's free plan, which fails closed (errors, never bills). Don't
attach a payment method unless you decide to; nothing here needs one.

## 6. Known gaps (2026-12-22)
- **Root typecheck:** fails on sim + client merged naively (the root tsconfig sweeps in `packages/input`); the
  `claude/thumb-war-integration` branch fixes it. On a merge of all current branches the root typecheck passes.
  *Status: fixed on `claude/thumb-war-integration` (root tsconfig scoped to sim/bots).*
- **Render budgets over at full quality with stand-in art:** ~70 draw calls/frame (bloom chain: 14 framebuffer
  passes), ~51 MB of render targets at 1280×800 DPR 1 (scales with DPR on phones). Report-only until P5.
  *Status (integration be2cfa7):* bloom is now VFX-only (4 passes). High tier in a fight: 59 calls / 58.9k triangles
  desktop, 57 / 57.7k phone. Still report-only.
- **Sim property failure (found by CI, 2026-12-22, rehearsal run 51075033979):** `packages/sim/test/properties.test.ts`
  "swapping the seats mirrors the whole bout (no P1/P2 bias)" fails with `PROP_RUNS=500`. fast-check
  `{ seed: -1944635493, path: "30:6:9:9:9:17:17:17:20:20:20:26:26:34:4:34:29" }`, counterexample
  `[[[41,0],[1,0],[0,0],[1,0],[1,128],[0,0],[1,0],[0,0],[0,11],[0,128]],"classic","classic"]`: at frame 18 the
  mirrored bout emits `hitPress` values `0|-1, 1|5` instead of `0|1, 1|-1`. A real seat asymmetry for the sim
  owner. Also: the property tests draw a fresh random seed each run, so this can pass or fail by luck. Print the
  seed (fast-check already does) and add each found counterexample as a fixed regression case.
  *Status: fixed by d5181da (sim seat-order fix, cherry-picked on the integration branch); 57/57 sim tests pass with PROP_RUNS=500.*
- **Mobile playtest is intermittent on GitHub runners:** (failed in 2 of 3 rehearsal runs, passed with retry in the third) `apps/client` test "mobile Side Profile: touch swipes, upgrade,
  tap, flick, edge margin" passes locally (8/8) but failed twice on `ubuntu-latest` (rehearsal run 51069378066):
  after the slow-swipe and lunge steps, `page.touchscreen.tap()` produced no `action` input within 5 s, while the
  fight was live (screenshot in the run's `thumb-war-client` artifact). Likely timing on the slower 2-vCPU runner
  with software GL. The fix belongs to the client owners (e.g. wait for the previous gesture to settle, or tap with
  CDP touch events and explicit timestamps like the swipes do). Don't skip or quarantine it.
  *Status: root cause found and fixed (integration 70a3ec5).* No touch was lost: SwiftShader drew the phone viewport
  at ~1.6 s per frame with the main thread free, so bytes reached the log one or two frames after the touch, past
  the test's fixed waits. The test now waits for game ticks; the pipeline is unit-tested for long frames;
  `TW_SLOW_FRAME_MS=1600` reproduces it locally; `failOnFlakyTests` makes a pass-on-retry fail CI.
- **§16.3 harness runs on the mock sim** (`simVersion: mock-1`). Switch to `packages/sim` before P3 exits; then
  run `check-net-report.mjs --require-real-sim` in CI.
- **Local asset branch:** `origin/local/assets` has 4 renders (`assets/blockout/renders/match_*.png`) with no
  manifest entry; the licence gate will fail when it merges until they're listed (or moved out of `assets/`).
- **One Thumb War workflow:** the sim, lab and integration branches add `thumb-war-sim` and `thumb-war-client` jobs
  to `.github/workflows/test.yml`. Everything they check is in `thumb-war.yml`: typecheck, tests with
  `PROP_RUNS=500`, Chromium + WebKit golden replays, the balance smoke, the input/client tests, the production
  build + hook-leak check, and the playtests. Drop both jobs from `test.yml` when merging, so nothing runs twice.
- The Content-Security-Policy allows `connect-src` to any `*.workers.dev`. Narrow it to the real API host once
  the backend URL exists.
