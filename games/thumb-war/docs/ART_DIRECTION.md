# Thumb War — Art direction: "Inked Comic × Title Bout"

> **REOPENED 2026-12-19 (D3).** The CD is re-challenging this direction. It is kept as the previous pick until a new one is chosen from the UI/UX board.

> Decided by the CD on 2026-12-18 (D3): mood-board option 1's hands staged in option 3's arena.
> Visual references: [`../lookdev/moodboard/out/board-mix.png`](../lookdev/moodboard/out/board-mix.png) (2D target) and
> [`../lookdev/camera/`](../lookdev/camera/) (3D look-dev scene with eight camera presets; `node camera/render.mjs` from `lookdev/`).
> Bible §12 summarizes this; this file is the full brief for anyone making art, including the local Blender session.

## 1. Direction in one line
Cartoon hands drawn like a Sunday comic (warm ink line, three hard tones, every crease), fighting in a toy wrestling ring under one hot spotlight in front of a dark crowd.

## 2. Pillars
1. **Readable at thumbnail size.** The ink line and team rims keep both thumbs legible on a small phone.
2. **Slightly cartoon, never mechanical.** Forms flow like a drawing: no visible joints, no rigid segments, no realistic skin.
3. **Title-bout drama.** The arena (spot, crowd, bokeh, sweat) supplies the excitement; the hands stay clean.

## 3. References (take, don't copy)
| Ref | Take | Leave |
|---|---|---|
| R1 line-art thumbs-up | Amount of detail: knuckle creases, thumb IP crease, nail, wrist lines | Its flat colouring |
| R2 cartoon thumbs-up | Soft cartoon proportions, chunky rounded fingers | Its outline-free gradients |
| R3 thumb-wrestling game | Thumb-tip masks, ring, crowd, face-off framing | Its execution, UI, characters and art (amateur; not ours) |

## 4. Palette
| Role | Hex |
|---|---|
| Skin tone A: light / base / shadow | `#ffe2cd` `#f7c3a0` `#e0946c` |
| Skin tone B: light / base / shadow | `#e4ad84` `#c98a5e` `#a3603a` |
| Ink (all outlines and creases) | `#4a2618` |
| You (team rim, wristband, contact disc) | `#2fe3d3` teal, **LOCKED** |
| Opponent | `#ff6a55` coral, **LOCKED** |
| Ring ropes | `#e8463a` `#efe4d0` `#2f5fe0` |
| Canvas / apron | `#efe4d0` / `#1f2b70` |
| Arena dark / crowd | `#0d0a12` / `#07050b` |
| Spot / title gold | `#ffe0b0` / `#f2b33a` |

At least 6 skin tones ship (§12.3). Each is a light/base/shadow triple following the same value steps as A and B.

## 5. Lighting
One hard warm overhead spot (visible cone, soft-edged shadow), a cool blue fill from the crowd side, low hemisphere ambient, ACES tone mapping, exposure 1.0. Team rims are a **shader term** (fresnel band), not lights, so they survive any camera. Bloom only on VFX and the spot cone.

## 6. Shape language & silhouettes
Chunky, rounded fingers that touch but stay **separated by ink**. The thumb is the longest, cleanest shape in frame. At gameplay size each thumb must read as a black silhouette against the canvas or the crowd. Masks never change the thumb's silhouette size (bible §11.4).

## 7. Materials (in-engine)
- Skin: toon shading with a **3-step ramp** (hard steps) and the fresnel team rim. No PBR skin, no pores, no subsurface.
- Ink: inverted-hull outline about 2.4 mm in world space (≈ 2–3 px on phone), colour `#4a2618`. Creases are drawn lines (geometry or texture), same ink.
- Cosmetics: same toon ramp and ink. Fabric masks get a stitched seam line; no realistic cloth.
- Arena: toon ramp; the bokeh and crowd may be soft. That is where the "painted" depth comes from.

## 8. Camera & composition
Decided (D1 + D7): **Side Profile is the default play camera**; Over-the-Knuckle is the selectable alternative; **Hero Low Angle** and **Ringside Broadcast** are for the chant intro, replays and the win screen only. Gameplay cameras keep both tips and their contact discs in frame. In Side Profile your hand is on the left (right in left-hand mode). Hands must read well in profile: the side silhouette of the fist and the thumb's bend are the hero shapes.

## 9. UI/HUD
Inter Display Black for titles; the gold-on-dark title plate from the board. Rounded pill buttons. HUD sits outside the fight zone and respects safe areas.

## 10. VFX language
Comic impact marks (ink burst lines, star pops) on clashes and parries. Sweat drops on Grit. Gold sparks on the pin count. Everything is inked, matching the hands. Reduced motion swaps the burst lines for a static flash.

## 11. Audio identity
Unchanged from bible §7: cartoon foley, crowd swells, ring bell, announcer.

## 12. Technical-art budget (mobile)
| Item | Budget |
|---|---|
| Triangles on screen | ≤ 60k (hands ≤ 12k each per rig contract) |
| Draw calls | ≤ 60 (outline hulls count) |
| Texture memory | ≤ 24 MB (KTX2) |
| Shadow-casting lights | 1 (the spot) |
| Particles alive | ≤ 400 |
| Post passes | ≤ 2 (bloom on VFX, output) |
| Initial download | ≤ 4 MB gz before first fight |

## 13. Asset specs
Rig contract: bible §12.4 (bone names, sockets, 12k tris, glTF Y-up metres). Additions from this direction:
- Model the **fist and thumb as smooth, continuous forms**; fingers are separate shells so the outline pass splits them.
- Deliver crease lines as a small ink-line texture (or thin geometry): finger middle joints, the fingertip tuck, the thumb IP crease (both sides), wrist lines.
- Vertex colour or a single 256² ramp mask for the 3 tones is enough; no painted skin texture.

## 14. Review checklist (visual-review)
- [ ] Both thumbs readable as silhouettes at 25% scale
- [ ] Ink line unbroken around hands; fingers visibly separated
- [ ] Teal/coral rims visible from every gameplay camera
- [ ] No joints or segment seams visible
- [ ] Spot, crowd and bokeh present; hands stay the brightest objects
