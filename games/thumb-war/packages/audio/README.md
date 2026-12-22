# @thumb-war/audio

Framework-free Web Audio engine for Thumb War, plus a **placeholder** sound kit synthesized in code.
No samples, nothing licensed, no dependencies. The final audio pack (recorded foley, original announcer, crowd, chant;
bible §7, §12.3) comes from the local machine and replaces kit buffers by `SoundId`.

## What it does

| Need (task / bible) | Where |
|---|---|
| Buses: master ← sfx / announcer / crowd / music; settings in dB, persisted by the caller (§9) | `engine.ts` `AudioSettings`, `setSettings`, `db.ts` (`sliderToDb` squares the slider) |
| Mobile unlock on first gesture, re-resume after OS suspends (§15.2) | `unlock()`, `attachUnlock(window)`, `setPageVisible()` |
| Ducking: the announcer ducks crowd −9 dB and music −12 dB on separate duck nodes, so volume settings are never overwritten | `duck.ts`, `DEFAULT_DUCK` |
| Voice limit (24) and per-sound cap (4), priority stealing | `voices.ts` |
| Loudness target: ≈ −19.8 LUFS integrated, sample peak ≈ −1.1 dBFS on a representative bout (mobile target −18 ±2); safety limiter on master | `LOUDNESS_TRIM_DB`, `npm run loudness`, `test/mix.test.ts` |
| Reduced audio (drops cosmetic cues with priority < 30, crowd −6 dB) and mute | `reducedAudio`, `muted` |
| Rollback safety: plays keyed by `(frame, type, player)`, never double-played; a sound whose event vanished after a re-sim is faded out and its caption and crowd swell are withdrawn | `ledger.ts`, `engine.update()` |
| Every §4.10 event → cues with seeded pitch/volume variation and hit-stop-aware follow-through | `cues.ts` `EVENT_CUES`, `resolveCues` |
| Crowd intensity follows the 30 s clock phases (Opening → Sweaty Palms → Sudden Grip) plus event swells | `crowd.ts` |
| Announcer captions for accessibility (§15.3) | `onCaption` / `onCaptionCancel` |

The event shape is `{ f, type, p, v }`, as emitted by `packages/sim` (`SimEvent`). It is declared structurally in
`events.ts`, so this package does not depend on the sim.

## Wiring it into the client

```ts
import { AudioEngine, SOUND_IDS, sliderToDb } from '@thumb-war/audio';

const audio = new AudioEngine({
  seed: matchSeed,                          // variation only
  settings: savedSettings.audio,            // { masterDb, musicDb, sfxDb, announcerDb, crowdDb, muted, reducedAudio }
  playerPan: [-0.3, 0.3],                   // which side is P1 depends on the camera preset (D7): set per camera
  onCaption: (c) => hud.caption(c.key, c.text, c.delaySec),
  onCaptionCancel: (key) => hud.retractCaption(key),
});
audio.attachUnlock(window);                 // first tap/click/key unlocks (iOS)
document.addEventListener('visibilitychange', () => audio.setPageVisible(!document.hidden));

// Chant intro (bible §9): pre-render the kit and start the crowd bed behind it.
audio.warmUp(SOUND_IDS); audio.startCrowd();

// After every sim advance (in the fixed-timestep loop, after rollback re-sims too):
audio.update({ events, from: firstSimulatedFrame, to: currentFrame });
//   events = all SimEvents of frames [from, to]; normal frame: from === to; after a rollback, from = rollback frame.
//   Optional: hitstop: { [`${f}:${type}:${p}`]: frames } to use the sim's exact hit-stop.

// New bout (frame numbers restart): audio.resetBout();
// Settings screen: audio.setSettings({ musicDb: sliderToDb(slider) }) and persist audio.settings yourself.
```

`apps/client/src/audio/audio.ts` on `claude/thumb-war-input-client` is an earlier, simpler stand-in. This package
replaces it. Map its 0…1 volumes with `sliderToDb`.

## Commands

```bash
npm install                      # from games/thumb-war (workspace root)
cd packages/audio
npm run typecheck                # tsc
npm test                         # vitest: mocked AudioContext + pure modules + offline mix loudness
npm run test:browser             # esbuild demo → Playwright smoke test in Chromium (real Web Audio)
npm run loudness -- out.wav      # BS.1770 report of the representative bout; WAV for ffmpeg ebur128
npm run verify                   # all of the above except loudness
```

To listen: `npm run bundle:demo`, then open `dist-demo/index.html`.

## Known gaps / TODO (CD and sound designer)

- **Sound identity is undecided.** Every sound is a placeholder. Choices for the CD / designer: the announcer's voice and
  script (the count captions are `ONE… TWO… THREE!`), crowd character, whether `moveStart` makes a sound at all,
  the chant, and the music (no music bed yet, only stings and the chant).
- All levels, jitter ranges, duck depths, crowd curves and the loudness trim are `[TUNE]`. Re-measure with
  `npm run loudness` when the final pack arrives, and on a real phone (only the digital signal was tested here).
- Loudness is measured on a scripted bout, not a sim replay. Re-measure with real replays once the client wires both.
- The peak is a sample peak, not a true peak. The master limiter (threshold −2 dB) is the safety net.
- Stereo pan per player is a guess until the camera presets decide sides.
- Haptics are out of scope (client).
