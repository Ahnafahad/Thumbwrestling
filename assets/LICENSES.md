# Asset licences

No third-party asset files are currently bundled: templates generate visuals procedurally and synthesize SFX with Web Audio.
When assets are added, every file must have a manifest entry (`source`, `license`, `author`, `modifications`), and
`packages/asset-pipeline/optimize.mjs --manifest <file>` refuses to process assets that lack one.

Third-party **skills** (code/docs, not game assets) and their licences are listed in `docs/SKILL_INVENTORY.md`; each vendored skill folder carries its upstream LICENSE/NOTICE.
