// Builds one mood board per style option, plus a contact sheet of all options.
// Usage: node board.mjs  ->  out/board-<id>.png, out/contact-sheet.png
// Everything is drawn in code (SVG): original art, no external images or paid tools.
import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { handSVG } from './hand.mjs';
import { STYLES } from './styles.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, 'out');
await mkdir(out, { recursive: true });

const TEAL = '#22d8c8', CORAL = '#ff6a55';
const MASKS = [
  { base: '#e8463a', accent: '#ffd23f' }, { base: '#2f5fe0', accent: '#f4f4f4' },
  { base: '#1fbf7a', accent: '#7a2fd0' }, { base: '#1a1a1a', accent: '#ffb000' },
];
let rid = 0;
const opp = (s) => ({ ...s, skin: s.oppSkin, rim: s.rim && { ...s.rim, color: s.oppRim || CORAL } });

// ---------- arena backgrounds per style ----------
function arena(id, W, H) {
  const k = `a${rid++}`;
  const floorY = H * 0.62;
  const ropes = (col, w, ink) => [0, 1, 2].map((i) => {
    const y = H * 0.40 + i * H * 0.075;
    return `<path d="M-20,${y} Q${W / 2},${y + 14} ${W + 20},${y}" fill="none" stroke="${['#e8463a', '#f4ede0', '#2f5fe0'][i]}" stroke-width="${w}" ${ink ? `stroke-linecap="round"` : ''}/>` +
      (ink ? `<path d="M-20,${y} Q${W / 2},${y + 14} ${W + 20},${y}" fill="none" stroke="${ink}" stroke-width="${w + 4}" opacity="0.9" style="mix-blend-mode:normal" transform="translate(0,0)"/>`.replace('stroke-width', 'data-x="1" stroke-width') : '');
  }).join('');
  const post = (x, c, ink) => `<rect x="${x - 9}" y="${H * 0.34}" width="18" height="${H * 0.33}" rx="6" fill="#8e94a6" ${ink ? `stroke="${ink}" stroke-width="3"` : ''}/>
    <rect x="${x - 15}" y="${H * 0.37}" width="30" height="${H * 0.2}" rx="10" fill="${c}" ${ink ? `stroke="${ink}" stroke-width="3"` : ''}/>`;
  if (id === 'ink') {
    // flat comic arena, halftone crowd, radiating burst
    let dots = '';
    for (let y = 8; y < floorY - 40; y += 16) for (let x = 8 + ((y / 16) % 2) * 8; x < W; x += 16) {
      const r = 2 + 5 * Math.max(0, 1 - Math.hypot(x - W / 2, y - H * 0.25) / (W * 0.55));
      dots += `<circle cx="${x}" cy="${y}" r="${r.toFixed(1)}"/>`;
    }
    const rays = Array.from({ length: 18 }, (_, i) => {
      const a = (i / 18) * Math.PI * 2, b = a + 0.12;
      return `<path d="M${W / 2},${H * 0.3} L${W / 2 + Math.cos(a) * W},${H * 0.3 + Math.sin(a) * W} L${W / 2 + Math.cos(b) * W},${H * 0.3 + Math.sin(b) * W} Z"/>`;
    }).join('');
    return `<rect width="${W}" height="${H}" fill="#ffcf4a"/><g fill="#ffb627">${rays}</g>
      <g fill="#e8463a" opacity="0.55">${dots}</g>
      <path d="M0,${floorY} L${W},${floorY} L${W},${H} L0,${H} Z" fill="#f4ede0" stroke="#4a2618" stroke-width="4"/>
      <path d="M0,${H - 30} L${W},${H - 30} L${W},${H} L0,${H} Z" fill="#2f5fe0" stroke="#4a2618" stroke-width="4"/>
      ${post(40, '#e8463a', '#4a2618')}${post(W - 40, '#2f5fe0', '#4a2618')}
      ${[0, 1, 2].map((i) => { const y = H * 0.40 + i * H * 0.075; return `<path d="M-20,${y} Q${W / 2},${y + 14} ${W + 20},${y}" fill="none" stroke="#4a2618" stroke-width="11" stroke-linecap="round"/><path d="M-20,${y} Q${W / 2},${y + 14} ${W + 20},${y}" fill="none" stroke="${['#e8463a', '#f4ede0', '#2f5fe0'][i]}" stroke-width="6"/>`; }).join('')}`;
  }
  // soft-lit arenas: spotlight gradient, bokeh crowd
  const dark = id === 'painted';
  let bokeh = '';
  let seed = id === 'painted' ? 11 : 5;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < 70; i++) {
    const x = rnd() * W, y = rnd() * floorY * 0.85, r = 6 + rnd() * 22;
    const c = ['#ff9a5a', '#ffd27a', '#ff6a55', '#7aa8ff', '#ffe9c0'][Math.floor(rnd() * 5)];
    bokeh += `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${r.toFixed(0)}" fill="${c}" opacity="${(0.15 + rnd() * (dark ? 0.45 : 0.3)).toFixed(2)}"/>`;
  }
  const crowd = dark ? Array.from({ length: 26 }, (_, i) => {
    const x = (i / 25) * W, h = 60 + rnd() * 50;
    return `<ellipse cx="${x}" cy="${floorY - 10}" rx="${24 + rnd() * 10}" ry="${h}" fill="#0b0810"/><circle cx="${x + rnd() * 8}" cy="${floorY - h - 18}" r="${20 + rnd() * 6}" fill="#0b0810"/>`;
  }).join('') : '';
  return `<defs>
      <radialGradient id="${k}s" cx="50%" cy="20%" r="75%"><stop offset="0" stop-color="${dark ? '#ffd9a0' : '#fff1de'}" stop-opacity="${dark ? 0.55 : 0.9}"/><stop offset="0.55" stop-color="${dark ? '#3a2a3a' : '#f3c9b8'}" stop-opacity="${dark ? 0.35 : 0.6}"/><stop offset="1" stop-color="${dark ? '#09060c' : '#b98ec4'}" stop-opacity="1"/></radialGradient>
      <linearGradient id="${k}f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${dark ? '#e8dcc8' : '#fbf1e4'}"/><stop offset="1" stop-color="${dark ? '#8a7a68' : '#e9d3c4'}"/></linearGradient>
      <filter id="${k}b"><feGaussianBlur stdDeviation="${dark ? 3 : 5}"/></filter>
      <radialGradient id="${k}c" cx="50%" cy="0%" r="100%"><stop offset="0" stop-color="#fff3d6" stop-opacity="${dark ? 0.55 : 0.25}"/><stop offset="1" stop-color="#fff3d6" stop-opacity="0"/></radialGradient>
    </defs>
    <rect width="${W}" height="${H}" fill="${dark ? '#0d0a12' : '#cfa8d6'}"/>
    <rect width="${W}" height="${H}" fill="url(#${k}s)"/>
    <g filter="url(#${k}b)">${bokeh}</g>${crowd}
    <path d="M${W * 0.08},${floorY} L${W * 0.92},${floorY} L${W},${H} L0,${H} Z" fill="url(#${k}f)"/>
    <path d="M0,${H - 26} L${W},${H - 26} L${W},${H} L0,${H} Z" fill="${dark ? '#1f2b70' : '#5a7bea'}"/>
    ${post(40, '#e8463a')}${post(W - 40, '#2f5fe0')}
    <g ${dark ? '' : `filter="url(#${k}b)" opacity="0.9"`}>${ropes()}</g>
    <path d="M${W * 0.32},0 L${W * 0.68},0 L${W * 0.86},${H} L${W * 0.14},${H} Z" fill="url(#${k}c)" style="mix-blend-mode:screen"/>`;
}

// ---------- logo per style ----------
function logo(id, x, y, size) {
  if (id === 'ink') return `<g transform="translate(${x},${y}) rotate(-4)" font-family="Inter Display" font-weight="900" font-size="${size}" text-anchor="middle">
    <text x="6" y="6" fill="#4a2618">THUMB WAR!</text><text fill="#fff" stroke="#4a2618" stroke-width="${size / 9}" paint-order="stroke">THUMB WAR!</text></g>`;
  if (id === 'vinyl') return `<g transform="translate(${x},${y})" font-family="Inter Display" font-weight="900" font-size="${size}" text-anchor="middle">
    <defs><linearGradient id="lg${rid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#ffc0a8"/></linearGradient></defs>
    <text y="5" fill="#c45a6a" opacity="0.6">Thumb War</text><text fill="url(#lg${rid++})" stroke="#e86a7a" stroke-width="${size / 14}" paint-order="stroke" letter-spacing="1">Thumb War</text></g>`;
  return `<g transform="translate(${x},${y})" font-family="Inter Display" font-weight="900" font-size="${size}" text-anchor="middle" letter-spacing="${size / 12}">
    <defs><linearGradient id="lg${rid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff6d0"/><stop offset="0.45" stop-color="#f2b33a"/><stop offset="0.5" stop-color="#a8681a"/><stop offset="1" stop-color="#ffd66a"/></linearGradient></defs>
    <rect x="${-size * 3.6}" y="${-size * 1.05}" width="${size * 7.2}" height="${size * 1.45}" rx="${size * 0.5}" fill="#1a1020" stroke="#f2b33a" stroke-width="3"/>
    <text fill="url(#lg${rid++})" stroke="#3a2008" stroke-width="2" paint-order="stroke">THUMB WAR</text></g>`;
}

// ---------- the face-off key frame ----------
function faceoff(s, id, W, H, opts = {}) {
  id = s.world || id; // a style can borrow another option's arena/lighting
  const sc = opts.scale || 1.05;
  const you = handSVG(s, { mirror: true, scale: sc, x: W / 2 - 252 * sc, y: H * 0.2, wrap: TEAL, mask: opts.masks ? MASKS[1] : null });
  const them = handSVG(opp(s), { scale: sc, x: W / 2 - 118 * sc, y: H * 0.2 - 6, wrap: CORAL, mask: opts.masks ? MASKS[0] : null });
  const sweat = id === 'painted' ? [0, 1, 2, 3, 4].map((i) => `<path d="M${W / 2 + (i - 2) * 26},${H * 0.22 + (i % 2) * 18} q4,10 0,14 q-4,-4 0,-14" fill="#e8fbff" opacity="0.85"/>`).join('') : '';
  const fx = id === 'ink'
    ? `<g stroke="#4a2618" stroke-width="5" stroke-linecap="round"><path d="M${W / 2 - 10},${H * 0.12} l-8,-30"/><path d="M${W / 2 + 20},${H * 0.13} l10,-28"/><path d="M${W / 2 + 46},${H * 0.17} l24,-18"/><path d="M${W / 2 - 38},${H * 0.16} l-22,-18"/></g>`
    : `<circle cx="${W / 2}" cy="${H * 0.17}" r="34" fill="#fff6c8" opacity="${id === 'painted' ? 0.75 : 0.5}" filter="blur(10px)"/>`;
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
    ${arena(id, W, H)}
    <ellipse cx="${W / 2}" cy="${H * 0.98}" rx="${W * 0.36}" ry="26" fill="#000" opacity="0.25" filter="blur(8px)"/>
    ${you}${them}${fx}${sweat}
    ${opts.logo ? logo(id, W / 2, H * 0.11, 54) : ''}
  </svg>`;
}

// ---------- board ----------
const css = `
*{box-sizing:border-box;margin:0}
body{width:1600px;height:1000px;font-family:Inter,sans-serif;color:#1d1720;background:#f3eee8;overflow:hidden}
.board{display:grid;grid-template-columns:980px 1fr;grid-template-rows:78px 1fr 96px;gap:14px;padding:18px;height:100%}
header{grid-column:1/3;display:flex;align-items:end;gap:28px}
h1{font-family:'Inter Display';font-weight:900;font-size:44px;letter-spacing:-1px;white-space:nowrap}
.pitch{font-size:17px;line-height:1.35;color:#4b4050;max-width:620px;padding-bottom:6px}
.blend{margin-left:auto;display:flex;flex-direction:column;gap:4px;width:250px;padding-bottom:4px}
.bar{display:flex;align-items:center;gap:8px;font-size:12px;font-weight:600;color:#5a5060}
.bar i{display:block;height:9px;border-radius:5px;background:#1d1720}
.hero{border-radius:14px;overflow:hidden;position:relative;box-shadow:0 6px 24px rgba(40,20,40,.18)}
.tag{position:absolute;left:12px;bottom:10px;background:rgba(0,0,0,.55);color:#fff;font-size:12px;padding:4px 9px;border-radius:20px}
.side{display:grid;grid-template-rows:1fr 180px;gap:14px;min-height:0}
.row2{display:grid;grid-template-columns:1fr 1fr;gap:14px;min-height:0}
.card{background:#fff;border-radius:14px;padding:12px;position:relative;overflow:hidden;box-shadow:0 2px 10px rgba(40,20,40,.08)}
.card h3{font-size:11px;letter-spacing:1.4px;text-transform:uppercase;color:#8a7f8e;margin-bottom:6px}
.sw{display:flex;gap:6px;margin-bottom:16px}.sw div{flex:1;height:26px;border-radius:7px;position:relative}
.sw span{position:absolute;bottom:-14px;left:0;font-size:9px;color:#8a7f8e;font-family:'JetBrains Mono'}
.notes{grid-column:1/3;display:grid;grid-template-columns:repeat(6,1fr);gap:12px}
.note{background:#fff;border-radius:12px;padding:11px 13px;font-size:13px;line-height:1.35;box-shadow:0 2px 10px rgba(40,20,40,.08)}
.note b{display:block;font-size:10px;letter-spacing:1.3px;text-transform:uppercase;color:#8a7f8e;margin-bottom:4px}
.mini{display:flex;gap:10px;align-items:end;height:100%}
`;

function board(id) {
  const s = STYLES[id];
  const swatch = (cols, labels) => `<div class="sw">${cols.map((c, i) => `<div style="background:${c}"><span>${labels ? labels[i] : c}</span></div>`).join('')}</div>`;
  const tile = (inner, vb = '0 0 400 440') => `<svg viewBox="${vb}" width="100%" height="100%">${inner}</svg>`;
  const N = {
    mix: { line: 'Option 1 warm brown ink, 3 px; creases kept', shade: 'Option 1 three hard cel tones + a small sweat sheen', tex: 'None on hands; the arena carries the texture', light: 'Option 3 hard overhead spot, dark crowd, thin teal/coral rims', cost: 'Low-medium. Toon shader + outline, arena light and VFX from option 3', read: 'Best of both: ink keeps silhouettes, dark arena makes them pop' },
    ink: { line: 'Warm brown ink, 3 px, weight drops on inner creases', shade: '3 hard cel tones, light from top-left', tex: 'None. Flat colour + halftone in the backdrop', light: 'Flat, graphic; drama from colour and burst lines', cost: 'Lowest. Toon shader + outline pass; simple textures', read: 'Best at thumbnail size. Ink holds silhouettes' },
    vinyl: { line: 'No outline. Soft crease lines only where forms fold', shade: 'Blended gradient + glossy toy highlights', tex: 'Smooth, slight subsurface warmth at edges', light: 'Soft key + bounce, bokeh crowd', cost: 'Medium. Needs good sculpt and a skin-ish shader', read: 'Good. Relies on rim colour for separation' },
    painted: { line: 'Thin ink on outer silhouette only', shade: 'Soft cel + painted skin grain', tex: 'Hand-painted pores, sweat sheen, stitched masks', light: 'Hard overhead spot, teal/coral rims, dark crowd', cost: 'Highest. Painted textures, more VFX, careful post', read: 'Good in the dark arena; detail is lost when small' },
  }[id];
  return `<!doctype html><html><head><meta charset="utf-8"><style>${css}</style></head><body><div class="board">
  <header><h1>${s.name}</h1><div class="pitch">${s.pitch}</div>
    <div class="blend">${Object.entries(s.blend).map(([r, v]) => `<div class="bar"><span style="width:118px">${{ R1: 'R1 line-art detail', R2: 'R2 cartoon shading', R3: 'R3 ring + masks' }[r]}</span><i style="width:${v * 1.3}px"></i>${v}%</div>`).join('')}</div>
  </header>
  <div class="hero">${faceoff(s, id, 980, 700, { logo: true, masks: id !== 'vinyl' })}<div class="tag">Key frame: face-off in the toy ring</div></div>
  <div class="side">
    <div class="row2">
      <div class="card"><h3>Hand, detail level</h3>${tile(handSVG(s, { x: 0, y: 0 }), '90 40 290 380')}</div>
      <div class="card"><h3>Cosmetics</h3>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px;height:88%">
        ${MASKS.map((m, i) => `<div>${tile(handSVG(i % 2 ? opp(s) : s, { mask: m, wrap: i % 2 ? CORAL : TEAL }), '180 40 130 150')}</div>`).join('')}
        </div></div>
    </div>
    <div class="row2">
      <div class="card"><h3>Palette</h3>${swatch([...s.skin].reverse(), ['light', 'base', 'shadow'])}${swatch([...s.oppSkin].reverse(), ['', 'opp. tone', ''])}${swatch([TEAL, CORAL, '#e8463a', '#2f5fe0', '#f4ede0'], ['you', 'opp.', 'rope', 'rope', 'canvas'])}</div>
      <div class="card"><h3>At phone size</h3><div class="mini">
        <div style="width:150px;height:105px;border-radius:8px;overflow:hidden">${faceoff(s, id, 980, 700, { masks: id !== 'vinyl' })}</div>
        <div style="width:62px;height:44px;border-radius:5px;overflow:hidden">${faceoff(s, id, 980, 700, { masks: id !== 'vinyl' })}</div></div></div>
    </div>
  </div>
  <div class="notes">${[['Line', N.line], ['Shading', N.shade], ['Texture', N.tex], ['Light', N.light], ['Production cost', N.cost], ['Readability', N.read]].map(([k, v]) => `<div class="note"><b>${k}</b>${v}</div>`).join('')}</div>
</div></body></html>`;
}

const browser = await chromium.launch();
const files = [];
for (const id of Object.keys(STYLES)) {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 1.5 });
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.setContent(board(id), { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  const f = join(out, `board-${id}.png`);
  await page.screenshot({ path: f });
  if (errs.length) console.error(id, errs);
  files.push(f); console.log('board', f);
  await page.close();
}
await browser.close();
const sheet = join(out, 'contact-sheet.png');
execFileSync('convert', [...files.map((f) => ['(', f, '-resize', '1600x', ')']).flat(), '-background', '#1d1720', '-splice', '0x16', '-append', '-bordercolor', '#1d1720', '-border', '16', sheet]);
console.log('sheet', sheet);
