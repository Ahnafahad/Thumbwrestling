// Three style treatments, each a different blend of the CD's three references:
//   R1 line-art hand (amount of detail) · R2 cartoon hand (soft cartoon shading/texture)
//   R3 thumb-wrestling game (masks, ring, crowd staging; execution too amateur)
export const STYLES = {
  ink: {
    name: 'Option 1 — Inked Comic',
    blend: { R1: 50, R2: 35, R3: 15 },
    pitch: 'Clean warm ink line, three-tone cel shading, every crease drawn. Sunday-comic charm, crisp at any size.',
    skin: ['#e39a74', '#f6c4a2', '#ffe0cb'], ink: '#4a2618', inkW: 3.2, inkDetail: 0.4,
    soft: 0, shadeOffset: 8, highlight: 0.0, nailColor: '#fbd9cb', lightOpacity: 0.85,
    oppSkin: ['#a8643e', '#c98a5e', '#e2ab82'],
  },
  vinyl: {
    name: 'Option 2 — Soft Vinyl Toy',
    blend: { R1: 25, R2: 55, R3: 20 },
    pitch: 'Rounded, glossy, gently blended shading like a collectible toy. Thin soft lines only where forms fold.',
    skin: ['#de9672', '#f4bb97', '#ffd9c2'], ink: null, inkW: 0, inkDetail: 0.6,
    detailColor: '#c47757', detailW: 2.2, detailOpacity: 0.75,
    soft: 6, shadeOffset: 9, highlight: 0.7, sss: '#ff6a4a', nailColor: '#ffe6dc', lightOpacity: 0.7,
    oppSkin: ['#9c5a38', '#c3855a', '#e0a77e'],
  },
  painted: {
    name: 'Option 3 — Painted Title Bout',
    blend: { R1: 35, R2: 30, R3: 35 },
    pitch: 'Cartoon forms with painted skin texture and hard arena light: teal/coral rims, sweat sheen, broadcast drama.',
    skin: ['#c98060', '#eab08e', '#ffd3b6'], ink: '#5a2c1c', inkW: 1.8, inkDetail: 0.45,
    detailColor: '#8a4a32', detailW: 1.8, detailOpacity: 0.7,
    soft: 4, shadeOffset: 10, highlight: 0.55, texture: 0.55, sss: '#ff5533', nailColor: '#f6d0c2',
    rim: { color: '#5ff0e0', w: 6, blur: true }, lightOpacity: 0.75,
    oppSkin: ['#8a4c30', '#b47650', '#d89c74'], oppRim: '#ff6a55',
  },
  mix: {
    name: 'Chosen — Inked Comic × Title Bout',
    blend: { R1: 45, R2: 30, R3: 25 },
    pitch: 'Option 1 hands (ink line, cel shading, every crease) staged in option 3 arena: hard spotlight, dark crowd, team rims, sweat.',
    world: 'painted',
    skin: ['#e0946c', '#f7c3a0', '#ffe2cd'], ink: '#4a2618', inkW: 3.2, inkDetail: 0.4,
    soft: 0, shadeOffset: 8, highlight: 0.35, nailColor: '#fbd9cb', lightOpacity: 0.85,
    rim: { color: '#3fe8d8', w: 5 },
    oppSkin: ['#a3603a', '#c98a5e', '#e4ad84'], oppRim: '#ff6a55',
  },
};
