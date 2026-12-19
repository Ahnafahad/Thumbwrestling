// Shared parametric grip: two right hands in profile, finger-locked, both thumbs straight up.
// viewBox 0 -50 400 500. Left hand (back + knuckles) = YOU (teal rim), right hand (palm side) = OPPONENT (coral rim).
export const TEAL = '#2fe3d3', CORAL = '#ff6a55';
const pill = (x, y, w, h) => { const r = h / 2; return `M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w - r} ${y + h}H${x + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`; };
export const P = {
  faL: 'M10 312L-170 470L-170 660L70 396Z',
  faR: 'M392 312L570 470L570 660L330 396Z',
  thumbL: 'M96 280C102 226 118 176 128 142C130 114 136 96 154 96C174 96 180 114 178 142C176 176 170 226 176 280',
  thumbR: 'M304 280C298 226 282 176 272 142C270 114 264 96 246 96C226 96 220 114 222 142C224 176 230 226 224 280',
  backL: 'M10 304C6 264 40 250 100 250L205 252L216 378C196 402 120 406 60 394C26 386 14 348 10 304Z',
  palmR: 'M188 256L300 250C360 250 394 262 392 300C390 346 376 384 340 394C280 406 214 402 196 380Z',
  fR0: pill(132, 292, 130, 32), fR1: pill(138, 326, 124, 32), fR2: pill(150, 360, 112, 32),
};
const ORDER = ['faL', 'faR', 'thumbL', 'thumbR', 'backL', 'palmR', 'fR0', 'fR1', 'fR2'];
const NAIL_L = 'M140 122C140 106 168 106 168 122C168 140 140 140 140 122Z';
const NAIL_R = 'M256 116C268 116 272 134 266 152C256 150 254 132 256 116Z';
const CREASES = ['M128 192q26 10 50 0', 'M126 232q28 10 54 0', 'M224 192q24 10 48 0', 'M222 232q26 10 52 2', 'M30 336q70 -22 110 -12', 'M320 300q-22 30 -10 74', 'M262 300q20 4 40 -2'];
const HI = ['M138 134C134 170 130 210 128 250', 'M258 134C262 170 262 210 266 250', 'M30 306C34 280 62 264 100 264', 'M300 276C340 270 370 280 376 306'];
const toneKey = id => id.startsWith('fR') ? (+id[2] % 2 ? 'fA' : 'fB') : id;

/** g: style object. opts: rims, pin, w, pinN */
export function grip(g, { rims = false, pin = false, w = 330, pinN = '2', vb = [0, 0, 400, 420] } = {}) {
  const F = g.fill, k = (id) => F[toneKey(id)] ?? F[id];
  const sw = g.sw ?? 0, st = (id) => (g.strokes?.[id] ?? g.stroke ?? 'none');
  const sh = g.shade, shd = sh ? ORDER.filter(i => !(g.noShade || []).includes(i)) : [];
  let defs = `<defs>${ORDER.map(i => `<path id="p-${i}" d="${P[i]}"/>`).join('')}${g.defs || ''}`;
  if (sh) defs += shd.map(i => `<clipPath id="c-${i}"><use href="#p-${i}"/></clipPath>`).join('');
  defs += '</defs>';
  let body = '';
  if (g.under) body += g.under();
  if (rims) {
    const rw = g.rimW ?? 14, rf = g.rimFilter ? `filter="url(#${g.rimFilter})"` : '';
    body += `<use href="#p-thumbL" fill="none" stroke="${TEAL}" stroke-width="${rw}" stroke-linejoin="round" stroke-linecap="round" ${rf}/>`;
    body += `<use href="#p-thumbR" fill="none" stroke="${CORAL}" stroke-width="${rw}" stroke-linejoin="round" stroke-linecap="round" ${rf}/>`;
  }
  let main = '';
  for (const i of ORDER) {
    main += `<use href="#p-${i}" fill="${k(i)}" stroke="${st(i)}" stroke-width="${sw}" stroke-linejoin="round" stroke-linecap="round"/>`;
    if (sh && shd.includes(i)) main += `<g clip-path="url(#c-${i})"><path transform="translate(${sh.dx ?? -12} ${sh.dy ?? -14})" fill-rule="evenodd" fill="${sh.c}" opacity="${sh.o ?? 1}" ${sh.filter ? `filter="url(#${sh.filter})"` : ''} d="M-600-600H1000V1000H-600Z${P[i]}"/></g>`;
    if (i === 'palmR') {
      for (let j = 0; j < 4; j++) main += `<circle cx="${40 + j * 38}" cy="266" r="19" fill="${F.kn ?? F.backL}" stroke="${st('backL')}" stroke-width="${sw * .8}"/>`;
    }
  }
  if (g.hi) main += HI.map(d => `<path d="${d}" fill="none" stroke="${g.hi.c}" stroke-width="${g.hi.w ?? 8}" stroke-linecap="round" opacity="${g.hi.o ?? .5}"/>`).join('');
  if (g.rimTop && rims) {
    const rf = g.rimFilter ? `filter="url(#${g.rimFilter})"` : '';
    main += `<use href="#p-thumbL" fill="none" stroke="${TEAL}" stroke-width="${g.rimTop}" stroke-linejoin="round" ${rf}/><use href="#p-thumbR" fill="none" stroke="${CORAL}" stroke-width="${g.rimTop}" stroke-linejoin="round" ${rf}/>`;
  }
  if (g.crease !== false) main += `<g fill="none" stroke="${g.creaseC ?? g.stroke ?? '#0006'}" stroke-width="${g.creaseW ?? Math.max(2, sw * .6)}" stroke-linecap="round" opacity="${g.creaseO ?? 1}">${CREASES.map(d => `<path d="${d}"/>`).join('')}</g>`;
  if (F.nail) main += `<path d="${NAIL_L}" fill="${F.nail}" stroke="${g.nailStroke ?? st('thumbL')}" stroke-width="${Math.max(1.5, sw * .5)}"/><path d="${NAIL_R}" fill="${F.nail}" stroke="${g.nailStroke ?? st('thumbR')}" stroke-width="${Math.max(1.5, sw * .5)}"/>`;
  if (g.over) main += g.over();
  const gf = g.filter ? `filter="url(#${g.filter})"` : '';
  let pn = '';
  if (pin) {
    const q = g.pin || {};
    pn = q.draw ? q.draw(247, 112, pinN) : `<g><circle cx="247" cy="112" r="46" fill="none" stroke="${CORAL}" stroke-width="${q.sw ?? 7}" stroke-dasharray="168 84" stroke-linecap="round" transform="rotate(-90 247 112)"/><circle cx="247" cy="40" r="25" fill="${q.bg ?? '#fff'}" stroke="${q.stroke ?? CORAL}" stroke-width="${q.bsw ?? 5}"/><text x="247" y="${40 + (q.fs ?? 28) * .36}" text-anchor="middle" font-family="${q.font ?? g.font ?? 'Inter'}" font-weight="900" font-size="${q.fs ?? 28}" fill="${q.fg ?? '#111'}">${pinN}</text></g>`;
  }
  return `<svg class="grip" xmlns="http://www.w3.org/2000/svg" viewBox="${vb.join(' ')}" width="${w}" height="${w * vb[3] / vb[2]}" ${g.pixel ? 'shape-rendering="crispEdges"' : ''} style="overflow:visible">${defs}<g ${gf}>${body}${main}</g>${pn}</svg>`;
}
