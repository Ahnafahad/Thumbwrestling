# Thumb War look-dev (decision aids, not game code)

> **Style and camera only.** The hands here are code-built placeholders: grip, thumb placement, thumb angles and the animation
> are guesses and are known to be wrong. Real geometry comes from work-order job G1 and the Blender grip blockout.
> Nothing in this folder feeds the simulation.

- `moodboard/`: art-direction mood boards for D3, drawn in code as SVG (original art, no paid tools).
  `npm install` here, then `node moodboard/board.mjs` writes `moodboard/out/board-*.png` and `contact-sheet.png`.
  Style options live in `moodboard/styles.mjs`; the hand drawing is in `moodboard/hand.mjs`.
- `camera/`: 3D look-dev of the chosen style ("Inked Comic × Title Bout") with eight camera presets (D1/D7).
  `node camera/render.mjs` writes `camera/out/*.png` and `camera-sheet.png`. To open it interactively, serve `camera/`
  with `node_modules/three` linked at `camera/vendor/three` (`ln -s ../../node_modules/three camera/vendor/three`).
