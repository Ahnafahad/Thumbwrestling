# Thumb War client: visual and mobile review (2026-12-19)

**Build:** `games/thumb-war/apps/client`, test build (`--mode test`, `?low` quality: pixel ratio 1, 512 shadow map, no bloom).
**Evidence:** `studio/reports/client/report.json` and `studio/reports/client/screenshots/` (screenshot names below are in that folder), from `node scripts/run-playtest.mjs games/thumb-war/apps/client`: typecheck, 24 client unit tests, build with the prod-hook check, and 8/8 Playwright tests (real keyboard on desktop, CDP touch on a Pixel 7 viewport). This review lives outside `studio/reports/client/` because the runner clears that folder on every run.
**Target:** `games/thumb-war/docs/ART_DIRECTION.md` (toon 3-step ramp, ink outlines, teal/coral team rims, a warm hard spot over a dark crowd with bokeh, a gold broadcast plate).
**Honesty note:** the hands are **stand-ins** (capsule parts on the §12.4 rig) and the sim is a **mock**. This is prototype art. The scores rate the shell and the style kit, not the final hands. Software GL (SwiftShader) runs without bloom, so the HDR sparks look flatter than they will on a phone GPU.

## Scores (1–5)

| Category | Score | Evidence | Notes |
|---|---|---|---|
| Readability | 4 | `desktop-12-side-midfight.png`, `mobile-m11-midfight.png` | Both tips and the contact discs read at a glance in Side Profile. Grip numbers and bars are clear. In a tangle the two thumbs overlap and lose their shape (stand-in geometry). |
| Silhouette | 2 | `desktop-20-knuckle-lunge.png`, `mobile-m05-lefthand-side.png` | Stand-in fists are balls with sausage fingers, and the grip is wrong (as in lookdev). The silhouette has to come from the Blender hand (G1). |
| Lighting | 4 | `desktop-12-side-midfight.png`, `mobile-m21-landscape-fight.png` | Warm hard key, dark crowd, readable shadows under the fists. With bloom off the spot cone is subtle. |
| Materials | 4 | `mobile-m11-midfight.png` | The 3-band ramp, ink hulls and team fresnel rims read as intended. The ink is noisy where hulls intersect inside the fist (overlapping stand-in parts). |
| Palette cohesion | 4 | `desktop-01-home.png`, `mobile-m03-settings.png` | Teal/coral, the gold plate and the cream canvas match the direction. The rope reds and blues are a little saturated next to the skin tones. |
| UI hierarchy | 4 | `mobile-m03-settings.png`, `desktop-13-result.png`, `mobile-m21-landscape-fight.png` | The clock plate leads, grip bars come second and the phase label third. Settings is clear, with touch targets ≥ 44 px. The result screen reads well over the dimmed ring. |
| Juice | 3 | `mobile-m21-landscape-fight.png` (clash star), `desktop-10-side-lunge.png` | Ink bursts, the clash star, sweat, shake, push-in and callouts are wired. Hit-stop and the full announcer wait for the real sim's events and the audio assets. |
| Art-direction match | 4 | all of the above | The environment, UI and style kit are on brief. The hands are the gap. |

## Fixed during this review
- **Ring logo read upside-down and mirrored** from the player's seat (Over-the-Knuckle). The box's top-face UVs are rotated 180°, so the texture is now flipped in both axes, and re-mirrored in left-hand mode. Now correct in `desktop-20-knuckle-lunge.png`.
- **The hero camera sat inside the player's forearm** (yaw −30°, and both arms run along Z), so the result screen blended through the thumb. Moved to a low 3/4 side angle (yaw 62°, pitch 8°, 0.40 m) in `src/config/framing.ts`. Now clean in `desktop-13-result.png` and in the intro.
- The "STAND-IN HANDS" HUD badge was removed. The Home screen note stays.

## Top 3 fixes (highest impact next)
1. **Real hands.** Swap in the Blender `.glb` (`adoptHandRig`, with the contract checked by `missingContractNames`). This fixes the silhouette, the ink noise inside the fist and the grip pose. Blocked on G1 and the local blockout.
2. **Portrait framing.** On a phone in portrait, the top ~40% of the screen is crowd (`mobile-m11-midfight.png`). Lower the portrait `look` height or raise the pitch in `framing.ts` once the grip measurements give the real hand height.
3. **Contact-moment punch.** Add hit-stop (a 2–4 f render hold, as §7 plans) and check bloom on a real GPU when the real sim's `clash`/`pin` events land. Desaturate the ropes slightly so the team rims own the colour.

## Mobile review

| Check | Result | Evidence |
|---|---|---|
| Touch swipes give the right bytes in both cameras and in left-hand mode | Pass | mobile tests 1–3 (4 directions × 2 cameras, plus left-hand) |
| Commit at 4 mm, upgrade to full inside 50 ms, a slow drag stays half, tap, flick | Pass | mobile test 1 (CDP touches with real-finger timestamps) |
| Touches inside the 24 px edge margin are ignored | Pass | mobile test 1 |
| `touch-action: none` on the gesture layer, no page zoom | Pass | `#gesture` in `ui.css`; viewport `user-scalable=no` |
| Text ≥ 14 px, buttons ≥ 44 px | Pass | `ui.css` mobile rules; `mobile-m03-settings.png` |
| Safe areas (`viewport-fit=cover`, `env(safe-area-inset-*)`) | Pass in CSS; not seen on a notched device | `ui.css` |
| Landscape: HUD inside the viewport, both thumbs framed | Pass | mobile test 5; `mobile-m20-landscape-home.png`, `mobile-m21-landscape-fight.png` |
| Audio unlocks on the first tap | Implemented (the context resumes on the first pointerdown); not heard in CI | `src/audio/audio.ts`, `src/main.ts` |
| iOS Safari / WebKit | **Unverified** (WebKit isn't installed here) | — |
| Frame rate on a real phone | **Unverified** (software GL only) | — |

### Real-device checklist for the CD (about 5 minutes)
There is no preview URL yet: public deployment needs your approval (D5, Cloudflare account). Until then, run `npm run dev -- --host` from `games/thumb-war/apps/client` on your own machine and open it on a phone on the same Wi-Fi.
1. Play one bout in Side Profile. Short swipes should feel like a nudge and long fast swipes like a lunge. No swipe should feel ignored.
2. Swipe in from the very edge of the screen. The game should ignore it, and the phone's back/home gesture should still work.
3. Turn on Left-hand mode, then switch to Over-the-Knuckle. "Toward the opponent" should still be the obvious direction.
4. On an iPhone: the notch and home bar shouldn't cover the grip bars or the pause button, and sound should start after the first tap.
5. After 3 bouts it should still be smooth (no stutter in clashes), and the phone shouldn't get hot.
