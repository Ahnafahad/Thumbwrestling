# Thumb War — UI/UX mood board: 12 directions (D3 reopened, 2026-12-19)

Each direction is a complete look: **UI chrome + how the hands are drawn + arena backdrop**. They are meant to be
far apart, so the CD can point at one (or "the buttons of 4 with the hands of 9") and we narrow from there.
Every direction shows the same two screens so they compare fairly:

- **Home / lobby** (portrait 390×844): player header (avatar, name, level bar, trophies, coins, gems), the hero
  grip in the centre, current mode chip ("Quick Match · Best of 3"), one big FIGHT button, bottom nav with 5 tabs
  (Shop, Thumbs, **Fight** (selected, raised), Trophy Road, Club), side shortcut icons (Events, Pass, Mail).
- **In-match HUD** (portrait 390×844): both players' names + Grip bars at the top (you = teal `#2fe3d3`,
  opponent = coral `#ff6a55`, these two stay in every direction), the 30-second clock, round pips (Bo3),
  the grip in the middle at fight scale, a pin counter ring on one thumb ("2"), a comic/impact callout, and a
  pause button. No touch buttons: the game is swipe-driven, so just show a faint swipe hint at the bottom.

**The grip (all directions):** taken from the CD's photo references. Two right hands meet in profile, palms
facing each other. The four fingers of each hand curl and hook into the other hand's curled fingers (a finger
lock), so one hand shows its back and knuckles, the other shows its palm side. Both thumbs stand straight up out
of the top of the lock, side by side and slightly apart, leaning a little toward each other like a tall arch.
Forearms leave the frame bottom-left and bottom-right. The thumbs are the tallest, cleanest shapes on screen.

| # | Name | UI chrome | Hands | Backdrop | Type (free/OFL) | Palette |
|---|---|---|---|---|---|---|
| 1 | **Sunday Funnies** | Cream panels with thick ink borders, slanted speech-bubble buttons, halftone fills, "POW" burst badges | Thick warm-ink outline, 3 hard cel tones, every crease drawn | Comic-panel ring with halftone crowd and radiating burst | Bangers + Comic Neue | cream `#f6ecd2`, ink `#2a1a12`, red `#e2382b`, yellow `#ffd23f` |
| 2 | **Vinyl Toy Box** | Glossy, fat, bevelled candy buttons with heavy bottom shadow (mobile-brawler style), rounded pill counters | Soft, chunky, toy-like with a specular highlight, no outline | Bright toy ring on a sky-blue gradient with soft clouds | Lilita One | sky `#3fa9f5`, yellow `#ffcf2e`, pink `#ff5fa2`, white |
| 3 | **Neon Night Arcade** | Dark glass panels, 1px neon strokes with glow, angled cut corners, scanline overlay | Dark silhouette hands lit only by thick teal/coral neon rims | Synthwave grid floor, magenta horizon, stars | Orbitron + Rajdhani | navy `#0a0b1e`, magenta `#ff2bd6`, cyan `#2fe3d3`, violet `#7b2cff` |
| 4 | **Lucha Fiesta** | Wrestling-poster layout: stacked woodtype headings, papel-picado banners, stamped star badges, zigzag borders | Flat colour hands wearing bright lucha masks on the thumb tips | Bunting and string lights over a hot-pink ring | Alfa Slab One + Rye | hot pink `#ff3d7f`, orange `#ff8a00`, green `#00b26b`, gold `#ffcc00` |
| 5 | **Clay Studio** | Lumpy hand-pinched panels, thumbprint texture, uneven edges, buttons look like flattened clay | Plasticine: rounded, matte, visible fingerprint smudges, tiny imperfections | Clay table-top ring with a felt backdrop | Fredoka | terracotta `#d9774a`, sage `#8fb07a`, cream `#f3e3c3`, cocoa `#5b3a29` |
| 6 | **Notebook Doodle** | Lined paper, blue ballpoint outlines, masking-tape labels, buttons are hand-boxed scribbles with crossed corners | Ballpoint sketch: blue pen lines, hatching for shade, no fill colour (paper shows through) | A doodled ring in a school exercise book, margin line, coffee ring | Permanent Marker + Patrick Hand | paper `#fbfaf4`, rule `#a9c7ea`, margin `#e66`, pen `#1f3fa8` |
| 7 | **70s Fight Broadcast** | TV-style lower-third chyrons, wood-grain bezel, rounded-rect CRT corners, orange stripe bands | Warm painted look, soft airbrushed shading, film grain | Smoky arena under a spotlight seen through CRT curvature | Bungee + Bebas Neue | brown `#3b2416`, orange `#f08a24`, mustard `#e7b33c`, cream `#f4e2c1` |
| 8 | **Floating Islands** (refs 3 & 4) | Glossy gold-framed buttons, chapter-map feel: the ring is a floating diorama island, level nodes 1–2–3–4 under it | Stylised 3D-look cartoon, soft gradients, gentle outline | Isometric floating ring island over a purple-pink sky | Luckiest Guy | violet `#8a4fd8`, pink `#f3a6d8`, gold `#ffc83d`, green `#46c46a` |
| 9 | **Paper Craft** | Layered construction paper with drop shadows, torn edges, brass split-pin details | Cut-paper shapes in 3 layered skin tones, torn-edge highlights | Paper diorama ring with cut-out crowd silhouettes | Chewy | kraft `#c9a36b`, red `#d8453a`, teal `#2a9d8f`, mustard `#e9c46a` |
| 10 | **Clean Sport** | Minimal flat UI, big numerals, lots of white space, one accent colour, thin hairlines (sports-app feel) | Flat 2-tone vector hands, no outline, crisp geometry | Off-white studio, a single coloured floor disc | Inter Display Black + Inter | off-white `#f4f2ee`, black `#111`, accent `#ff4d00` |
| 11 | **Pixel Arena 16-bit** | Chunky pixel frames, dithered gradients, blinking "PRESS FIGHT", sprite icons | Pixel-art hands (render at 1/4 size, upscale with nearest-neighbour), 4-shade ramp | Pixel ring with tiled crowd and a parallax banner | Press Start 2P + VT323 | `#1d2b53` `#7e2553` `#ff004d` `#ffec27` `#29adff` |
| 12 | **Street Sticker Bomb** | Brick wall, spray-paint tags and drips, buttons as peeling vinyl stickers with white die-cut borders | Bold sticker outline (white then black), flat fills, slight rotation | Rooftop/backyard street ring with chain-link fence and graffiti | Permanent Marker + Rubik Mono One | brick `#8b3a2e`, black, lime `#b8ff3c`, spray pink `#ff2e88` |

All art is original and drawn in code (SVG/CSS). Fonts are SIL OFL via `@fontsource/*` npm packages. No logos, characters or UI copied from any reference game.
