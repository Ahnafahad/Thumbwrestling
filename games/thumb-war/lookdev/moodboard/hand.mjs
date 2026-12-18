// Parametric SVG thumb-up fist (right hand, fingers to the left, wrist bottom-right), 400×420 box.
// One drawing, several render treatments, so mood-board options differ in *style*, not in drawing.

export const PARTS = {
  arm: 'M196,316 C202,356 206,420 206,700 L420,700 C380,520 330,400 290,306 Z',
  back: 'M170,194 C204,182 262,180 294,204 C322,228 326,282 304,320 C288,346 252,356 214,354 L170,352 Z',
  pinky: 'M150,322 L226,322 C236,322 240,330 240,339 C240,350 234,358 224,358 L150,358 C140,358 134,350 134,340 C134,330 140,322 150,322 Z',
  ring: 'M136,282 L228,282 C240,282 246,292 246,304 C246,317 238,326 226,326 L136,326 C124,326 116,316 116,304 C116,291 124,282 136,282 Z',
  middle: 'M132,238 L230,238 C243,238 250,250 250,262 C250,276 242,286 228,286 L132,286 C118,286 110,275 110,262 C110,249 118,238 132,238 Z',
  index: 'M140,192 L232,194 C246,195 252,207 252,220 C252,233 244,242 230,242 L140,242 C126,242 118,231 118,217 C118,203 126,192 140,192 Z',
  thumb: 'M212,214 C204,176 202,130 208,96 C212,68 228,50 249,52 C270,54 279,76 277,100 C275,132 268,164 268,196 C268,212 276,226 290,238 C264,242 230,234 212,214 Z',
  nail: 'M219,95 C217,76 228,63 243,63 C256,64 262,76 260,93 C250,100 230,101 219,95 Z',
};
export const ORDER = ['arm', 'back', 'pinky', 'ring', 'middle', 'index', 'thumb'];

// Detail lines (reference 1 level of detail): joints, fingertip tucks, thumb creases, wrist.
export const DETAILS = {
  // [path, weight 0..1] weight lets a style keep only the strongest lines
  lines: [
    ['M168,200 C166,212 166,228 168,240', 0.9], // index middle joint
    ['M164,246 C162,258 162,272 164,284', 0.9],
    ['M166,290 C164,300 164,312 166,322', 0.9],
    ['M176,327 C175,336 175,346 176,354', 0.8],
    ['M226,212 C232,218 236,226 236,234', 0.7], // index fingertip tucking into palm
    ['M230,256 C236,262 238,270 238,278', 0.6],
    ['M228,298 C232,304 234,312 233,320', 0.6],
    ['M213,152 C220,149 228,149 236,151', 0.8], // thumb IP crease
    ['M214,160 C220,158 226,158 232,159', 0.45],
    ['M268,140 C266,170 266,190 270,206', 0.5], // thumb back contour
    ['M232,218 C240,224 252,228 262,230', 0.6], // thumb web
    ['M224,372 C246,370 270,372 288,378', 0.5], // wrist creases
    ['M226,382 C246,380 266,382 282,388', 0.35],
    ['M262,214 C276,226 288,246 292,266', 0.35], // tendon hint on back of hand
  ],
  // highlight blobs (reference 2 cartoon sheen)
  highlights: [
    ['M222,80 C224,70 232,64 240,64 C236,72 230,80 222,86 Z', 1],
    ['M218,120 C220,108 224,100 228,96 C228,112 226,130 222,146 Z', 0.8],
    ['M128,206 C134,198 146,196 160,197 C148,200 138,204 130,212 Z', 0.9],
    ['M124,252 C130,244 142,242 156,243 C144,246 134,250 126,258 Z', 0.9],
    ['M128,294 C134,288 146,286 158,287 C146,290 136,294 130,300 Z', 0.9],
    ['M146,331 C152,326 160,325 170,326 C162,328 154,331 148,336 Z', 0.8],
    ['M190,196 C214,188 250,188 274,200 C250,196 214,196 192,204 Z', 0.7],
  ],
};

let uid = 0;
/**
 * @param {object} s style: { skin:[shadow, base, light], ink, inkW, inkDetail (0..1 threshold),
 *   soft (blur px for shading), shadeOffset, texture (0..1), rim:{color, w, blur}|null,
 *   highlight (0..1), sss (subsurface edge colour)|null, nailColor }
 * @param {object} o { mirror, x, y, scale, mask:{...}|null, wrap: colour|null }
 */
export function handSVG(s, o = {}) {
  const id = `h${uid++}`;
  const [shadow, base, light] = s.skin;
  const tf = `translate(${o.x || 0},${o.y || 0}) scale(${(o.mirror ? -1 : 1) * (o.scale || 1)},${o.scale || 1})${o.mirror ? ' translate(-400,0)' : ''}`;
  const off = s.shadeOffset ?? 8;
  const defs = [];
  defs.push(`<filter id="${id}b" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="${s.soft || 0}"/></filter>`);
  if (s.texture) {
    defs.push(`<filter id="${id}n" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="4"/><feColorMatrix type="saturate" values="0"/><feComponentTransfer><feFuncA type="linear" slope="${s.texture}"/></feComponentTransfer></filter>`);
  }
  let body = '';
  for (const p of ORDER) {
    const d = PARTS[p];
    defs.push(`<clipPath id="${id}c${p}"><path d="${d}"/></clipPath>`);
    let g = `<path d="${d}" fill="${shadow}"/>`;
    // body light: shape shifted up-left, so shadow remains on the lower-right (cel) edge
    g += `<g clip-path="url(#${id}c${p})"><path d="${d}" fill="${base}" transform="translate(${-off},${-off * 1.1})" ${s.soft ? `filter="url(#${id}b)"` : ''}/>`;
    // top light band
    g += `<path d="${d}" fill="${light}" opacity="${s.lightOpacity ?? 0.9}" transform="translate(${-off * 2.4},${-off * 2.8})" ${s.soft ? `filter="url(#${id}b)"` : ''}/>`;
    if (s.sss) g += `<path d="${d}" fill="none" stroke="${s.sss}" stroke-width="10" opacity="0.35" filter="url(#${id}b)"/>`;
    if (s.texture) g += `<rect x="0" y="0" width="420" height="700" filter="url(#${id}n)" style="mix-blend-mode:multiply" opacity="0.5"/>`;
    if (s.rim && ['arm', 'back', 'thumb'].includes(p)) g += `<path d="${d}" fill="none" stroke="${s.rim.color}" stroke-width="${s.rim.w}" transform="translate(-5,2)" opacity="0.95"/>`;
    g += '</g>';
    if (s.ink) g += `<path d="${d}" fill="none" stroke="${s.ink}" stroke-width="${s.inkW}" stroke-linejoin="round"/>`;
    if (p === 'thumb') {
      // nail
      g += `<path d="${PARTS.nail}" fill="${s.nailColor}"/>`;
      g += `<path d="M226,74 C230,68 238,66 246,67" fill="none" stroke="#fff" stroke-opacity="0.8" stroke-width="3" stroke-linecap="round"/>`;
      if (s.ink) g += `<path d="${PARTS.nail}" fill="none" stroke="${s.ink}" stroke-width="${s.inkW * 0.7}"/>`;
      else g += `<path d="${PARTS.nail}" fill="none" stroke="${shadow}" stroke-width="1.5"/>`;
    }
    body += g;
  }
  // detail lines + highlights
  const lineCol = s.detailColor || s.ink || shadow;
  body += DETAILS.lines.filter(([, w]) => w >= (s.inkDetail ?? 0.5))
    .map(([d, w]) => `<path d="${d}" fill="none" stroke="${lineCol}" stroke-width="${(s.detailW || 2) * (0.6 + w * 0.5)}" stroke-linecap="round" opacity="${s.detailOpacity ?? 0.9}"/>`).join('');
  if (s.highlight) body += DETAILS.highlights.map(([d, w]) => `<path d="${d}" fill="#fff" opacity="${s.highlight * w}" ${s.soft ? `filter="url(#${id}b)"` : ''}/>`).join('');
  if (o.wrap) body += wrapSVG(o.wrap, s);
  if (o.mask) body += maskSVG(o.mask, s);
  return `<g transform="${tf}"><defs>${defs.join('')}</defs>${body}</g>`;
}

// Knuckle wrap / wristband cosmetic.
function wrapSVG(c, s) {
  const ink = s.ink ? `stroke="${s.ink}" stroke-width="${s.inkW * 0.8}"` : `stroke="rgba(0,0,0,0.25)" stroke-width="1.5"`;
  return `<path d="M200,326 C232,318 268,314 294,312 L304,340 C274,342 238,346 206,354 Z" fill="${c}" ${ink}/>
    <path d="M204,338 C236,332 268,328 298,326" fill="none" stroke="#fff" stroke-opacity="0.35" stroke-width="3"/>`;
}

// Thumb-tip luchador-style mask cosmetic (original design: simple shapes, team colours).
function maskSVG(m, s) {
  const ink = s.ink || 'rgba(40,20,20,0.55)';
  const w = s.ink ? s.inkW * 0.8 : 1.5;
  return `<g>
    <path d="M206,112 C204,84 222,52 249,52 C273,53 281,78 278,110 C266,118 222,120 206,112 Z" fill="${m.base}" stroke="${ink}" stroke-width="${w}"/>
    <path d="M216,104 C214,84 228,62 248,60 C238,74 232,90 232,106 Z" fill="${m.accent}" opacity="0.95"/>
    <path d="M276,104 C278,84 266,62 250,60 C258,74 262,90 262,106 Z" fill="${m.accent}" opacity="0.95"/>
    <path d="M224,94 C230,86 240,86 244,94 C238,100 230,100 224,94 Z" fill="#fff" stroke="${ink}" stroke-width="${w * 0.8}"/>
    <path d="M252,94 C256,86 266,86 271,94 C266,100 257,100 252,94 Z" fill="#fff" stroke="${ink}" stroke-width="${w * 0.8}"/>
    <circle cx="236" cy="94" r="3.2" fill="#1b1b1b"/><circle cx="260" cy="94" r="3.2" fill="#1b1b1b"/>
    <path d="M210,112 C228,118 260,118 277,110" fill="none" stroke="#fff" stroke-dasharray="3 4" stroke-width="2" opacity="0.8"/>
    <path d="M222,70 C228,62 236,58 244,57" fill="none" stroke="#fff" stroke-opacity="0.55" stroke-width="3" stroke-linecap="round"/>
  </g>`;
}
