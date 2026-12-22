# Asset pipeline

Source `.glb`, images and audio → small, hashed files in `apps/client/public/a/` and a typed manifest in `apps/client/src/platform/assets/manifest.gen.ts`. Commit both.

```
npm run build -w @thumb-war/assets        # build what assets.config.json lists
npm run check -w @thumb-war/assets        # CI: fail if the committed output is out of date
npm run check:hand -w @thumb-war/assets   # read-only: run the hands on origin/local/assets through the pipeline
npm test -w @thumb-war/assets
```

Needs `ffmpeg` with libopus and libmp3lame for audio. Everything else is installed by npm.

```json
{ "assets": [
  { "id": "hand", "kind": "model", "src": "assets/models/hand_v1.glb", "load": "boot", "budget": { "triangles": 12000 }, "expect": { "nodes": ["wrist"], "clips": ["grip_idle"] } },
  { "id": "bell", "kind": "audio", "src": "assets/audio/bell.wav", "load": "core" }
] }
```

- `load`: `boot` (before the menu), `core` (cached for offline play), `lazy` (cached when first used).
- **Models:** duplicate data removed, attributes quantized, meshopt compression. Names, hierarchy, skin, clips and triangle count must survive; the build compares the result with its source and runs the Khronos validator.
- **Textures:** WebP by default. `ktx2` uses a quarter of the GPU memory or less, but the first one adds a 250 KB (gz) transcoder download. With only the hand's 512² texture, WebP is the better deal.
- **Audio:** Opus in WebM plus an MP3 for browsers without it.
- **Budgets** are in `src/config.ts`; going over fails the build.
- **Licences** come from `assets/asset-manifest.json`. Anything but `project` or CC0 fails: it needs a Creative Director decision.
