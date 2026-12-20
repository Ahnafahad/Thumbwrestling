// v2 hand: soft-3D cartoon render of the grip geometry (fatter/shorter thumbs, shorter forearms). Same for all variants.
import { TEAL, CORAL } from './grip.mjs';
const pill = (x, y, w, h) => { const r = h / 2; return `M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w - r} ${y + h}H${x + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`; };
export const HP = {
  faL: 'M40 300L-40 430L-120 650L88 410Z', faR: 'M360 300L440 430L520 650L312 410Z',
  thumbL: 'M92 284C98 240 112 200 120 168C118 134 128 114 154 114C182 114 190 134 186 168C182 200 174 242 180 284',
  thumbR: 'M308 284C302 240 288 200 280 168C282 134 272 114 246 114C218 114 210 134 214 168C218 200 226 242 220 284',
  backL: 'M10 304C6 264 40 250 100 250L205 252L216 378C196 402 120 406 60 394C26 386 14 348 10 304Z',
  palmR: 'M188 256L300 250C360 250 394 262 392 300C390 346 376 384 340 394C280 406 214 402 196 380Z',
  fR0: pill(132, 292, 130, 33), fR1: pill(138, 327, 124, 33), fR2: pill(150, 362, 112, 33),
};
export const THUMB_TIP = { L: [154, 140], R: [246, 140] };
const ORDER = ['faL', 'faR', 'thumbL', 'thumbR', 'backL', 'palmR', 'fR0', 'fR1', 'fR2'];
const hex = (h) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, t) => { const A = hex(a), B = hex(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
const ARM_L = HP.faL, ARM_R = HP.faR;
const band = (x, y, rot, w, h, fill, extra = '') => `<g transform="translate(${x} ${y}) rotate(${rot})"><rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="9" fill="${fill}" stroke="#2a1a1a" stroke-width="4.5"/><rect x="${-w / 2 + 6}" y="${-h / 2 + 4}" width="${w - 12}" height="${h * .28}" rx="4" fill="#fff" opacity=".4"/>${extra}</g>`;
const clipArms = (inner) => `<clipPath id="armc"><path d="${ARM_L}"/><path d="${ARM_R}"/></clipPath><g clip-path="url(#armc)">${inner}</g>`;
const bothBands = (fill, extra = '', w = 150, h = 34, y = 416) => clipArms(band(26, y, 32, w, h, fill, extra) + band(374, y, -32, w, h, fill, extra));
const wrap = (id, f) => `<g stroke="#2a1a1a" stroke-width="3.5">${f}</g>`;
// accessories drawn over the hand (viewBox 0 0 400 420)
export const ACC = {
  none: () => '',
  teal: () => bothBands(`url(#tealg)`),
  tape: () => `<g clip-path="url(#fistc)">${[300, 336, 372].map(y => `<rect x="0" y="${y}" width="400" height="14" fill="#f4f1e4" stroke="#2a1a1a" stroke-width="3" transform="rotate(-3 200 ${y})"/>`).join('')}</g>`,
  gloves: () => `<g clip-path="url(#fistc)"><path d="M0 290H400V420H0Z" fill="url(#redg)" stroke="#2a1a1a" stroke-width="4.500"/><path d="M0 290H400" stroke="#fff" stroke-width="6" opacity=".35"/></g>` + bothBands('url(#redg)', '', 140, 30, 416),
  flower: () => bothBands('url(#pinkg)', [0, 1, 2].map(i => `<circle cx="${-30 + i * 30}" cy="0" r="9" fill="#fff4a0" stroke="#2a1a1a" stroke-width="2.5"/><circle cx="${-30 + i * 30}" cy="0" r="3.500" fill="#f0a020"/>`).join('')),
  sweat: () => bothBands('#f7f7f7', '<path d="M-60 -6H60M-60 6H60" stroke="#e03a3a" stroke-width="4"/>', 150, 38),
  sports: () => `<g clip-path="url(#fistc)">${[[120, 320, -35], [270, 330, 35]].map(([x, y, r]) => `<rect x="${x - 70}" y="${y - 14}" width="140" height="28" fill="#e8c98a" stroke="#2a1a1a" stroke-width="3.500" transform="rotate(${r} ${x} ${y})"/>`).join('')}</g>`,
  belt: () => bothBands('#2a2a30', '<rect x="-24" y="-17" width="48" height="34" rx="8" fill="url(#goldg)" stroke="#2a1a1a" stroke-width="4"/><circle cx="0" cy="0" r="8" fill="#ff4a3a" stroke="#2a1a1a" stroke-width="2.500"/>', 150, 40),
  beads: () => bothBands('#7a4a2a', [-54, -36, -18, 0, 18, 36, 54].map((x, i) => `<circle cx="${x}" cy="0" r="9" fill="${['#ff5a5a', '#ffd23f', '#3ad07a', '#3aa0ff'][i % 4]}" stroke="#2a1a1a" stroke-width="2.500"/>`).join(''), 150, 26),
  rings: () => [[40, 266], [78, 266], [116, 266], [154, 266]].map(([x, y]) => `<circle cx="${x}" cy="${y + 8}" r="19" fill="none" stroke="url(#goldg)" stroke-width="7"/><circle cx="${x}" cy="${y + 8}" r="19" fill="none" stroke="#2a1a1a" stroke-width="1.500"/>`).join('') + `<ellipse cx="154" cy="262" rx="30" ry="9" fill="url(#goldg)" stroke="#2a1a1a" stroke-width="3.500"/><ellipse cx="246" cy="262" rx="30" ry="9" fill="url(#goldg)" stroke="#2a1a1a" stroke-width="3.500"/><circle cx="246" cy="262" r="6" fill="#ff3a4a"/>`,
  mitten: () => bothBands('#e8f2ff', Array.from({ length: 6 }, (_, i) => `<path d="M${-60 + i * 24} -20V20" stroke="#4a86c8" stroke-width="7"/>`).join(''), 160, 48),
  stickers: () => `<path d="M154 126l6 12 14 2-10 9 3 14-13-7-13 7 3-14-10-9 14-2z" fill="#ffd23f" stroke="#2a1a1a" stroke-width="3.500" transform="translate(0 4)"/><path d="M264 140c-10-14-26 2-12 16l12 12 12-12c14-14-2-30-12-16z" fill="#ff4a8a" stroke="#2a1a1a" stroke-width="3.500"/>`,
  mask: () => {
    const m = (x0, x1, c, t, eyes) => { let z = ''; const n = Math.ceil((x1 - x0) / 12); for (let i = 0; i < n; i++) z += `L${x1 - i * 12 - 6} 176L${x1 - i * 12 - 12} 166`; return `<g clip-path="url(#mk${x0})"><path d="M${x0} 90H${x1}V166${z}Z" fill="${c}" stroke="#2a1a1a" stroke-width="4"/><path d="M${x0} 108H${x1}" stroke="${t}" stroke-width="10"/><path d="M${x0} 158H${x1}" stroke="${t}" stroke-width="6"/>${eyes.map(e => `<path d="M${e - 11} 138Q${e} 122 ${e + 11} 138Q${e} 148 ${e - 11} 138Z" fill="#fff" stroke="#2a1a1a" stroke-width="3.500"/><circle cx="${e}" cy="137" r="4" fill="#2a1a1a"/>`).join('')}</g>`; };
    return `<clipPath id="mk110"><path d="${HP.thumbL}"/></clipPath><clipPath id="mk205"><path d="${HP.thumbR}"/></clipPath>` + m(110, 196, '#2fb0ff', '#ffd23f', [141, 167]) + m(205, 290, '#ff4a8a', '#ffd23f', [233, 259]) + `<path d="${HP.thumbL}" fill="none" stroke="#2a1a1a" stroke-width="4.500"/><path d="${HP.thumbR}" fill="none" stroke="#2a1a1a" stroke-width="4.500"/>`;
  },
};
export function hand(skin, acc = 'none', { rims = false, pin = false, w = 280, ring = true } = {}) {
  const hi = mix(skin, '#ffffff', .42), lo = mix(skin, '#6a2a18', .32), lo2 = mix(skin, '#6a2a18', .52), arm = mix(skin, '#6a2a18', .12);
  let defs = `<defs>${ORDER.map(i => `<path id="h-${i}" d="${HP[i]}"/>`).join('')}
<radialGradient id="sk" cx=".3" cy=".2" r=".95"><stop offset="0" stop-color="${hi}"/><stop offset=".5" stop-color="${skin}"/><stop offset="1" stop-color="${lo}"/></radialGradient>
<radialGradient id="ska" cx=".3" cy=".2" r="1"><stop offset="0" stop-color="${mix(arm, '#fff', .2)}"/><stop offset=".6" stop-color="${arm}"/><stop offset="1" stop-color="${lo}"/></radialGradient>
<filter id="bl" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="6"/></filter>
<linearGradient id="tealg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7ff5e8"/><stop offset="1" stop-color="#14b0a0"/></linearGradient>
<linearGradient id="redg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff7a6a"/><stop offset="1" stop-color="#c8281e"/></linearGradient>
<linearGradient id="pinkg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffb0d8"/><stop offset="1" stop-color="#e0509a"/></linearGradient>
<linearGradient id="goldg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff0a0"/><stop offset=".5" stop-color="#ffc83d"/><stop offset="1" stop-color="#c98a0c"/></linearGradient>
<clipPath id="fistc"><use href="#h-backL"/><use href="#h-palmR"/></clipPath>`;
  for (const i of ORDER) defs += `<clipPath id="c-${i}"><use href="#h-${i}"/></clipPath>`;
  defs += '</defs>';
  let under = '';
  if (rims) under = `<use href="#h-thumbL" fill="none" stroke="${TEAL}" stroke-width="17" stroke-linejoin="round"/><use href="#h-thumbR" fill="none" stroke="${CORAL}" stroke-width="17" stroke-linejoin="round"/>`;
  let main = '';
  for (const i of ORDER) {
    const f = i.startsWith('fa') ? arm : 'url(#sk)';
    main += `<use href="#h-${i}" fill="${f}" stroke="#2a1a1a" stroke-width="4.5" stroke-linejoin="round"/>`;
    if (i.startsWith('fa')) continue;
    main += `<g clip-path="url(#c-${i})"><path transform="translate(-10 -14)" fill-rule="evenodd" fill="${lo2}" opacity="${i.startsWith('fa') ? .2 : .5}" filter="url(#bl)" d="M-600-600H1000V1000H-600Z${HP[i]}"/><use href="#h-${i}" fill="none" stroke="#fff" stroke-width="7" opacity=".5" transform="translate(4 5)"/></g>`;
    if (i === 'palmR') for (let j = 0; j < 4; j++) main += `<circle cx="${40 + j * 38}" cy="266" r="19" fill="url(#sk)" stroke="#2a1a1a" stroke-width="4"/><path d="M${30 + j * 38} 258q8-7 16-2" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round" opacity=".6"/>`;
  }
  const nl = 'M132 134C132 116 176 116 176 134C176 158 132 158 132 134Z', nr = 'M258 128C274 128 280 152 272 172C258 170 254 148 258 128Z';
  main += `<path d="${nl}" fill="#fff6ee" stroke="#2a1a1a" stroke-width="3.500"/><path d="M140 128q14-6 28 0" stroke="#fff" stroke-width="4" fill="none" opacity=".9"/><path d="${nr}" fill="#fff6ee" stroke="#2a1a1a" stroke-width="3.500"/>`;
  main += `<g fill="none" stroke="${lo2}" stroke-width="3" stroke-linecap="round" opacity=".7"><path d="M126 210q28 10 54 0M124 246q30 10 58 0M222 210q26 10 52 0M220 246q28 10 56 2M36 340q70-22 108-12M322 300q-22 30-10 74"/></g>`;
  main += ACC[acc]();
  let pn = '';
  if (pin) pn = `<circle cx="246" cy="150" r="50" fill="none" stroke="${CORAL}" stroke-width="8" stroke-dasharray="150 60" stroke-linecap="round" transform="rotate(-90 246 150)"/><circle cx="246" cy="150" r="50" fill="none" stroke="#2a1a1a" stroke-width="2" opacity=".4"/>`;
  return `<svg class="hand" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 420" width="${w}" height="${w * 420 / 400}" style="overflow:visible">${defs}${under}${main}${pn}</svg>`;
}
